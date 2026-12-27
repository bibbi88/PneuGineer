import { appState } from '../app/AppState';
import { configFromLegacy } from '../components/valve52Configurable';
import type { Component } from '../core/types';
import {
  GUIDE_CREDIT,
  GUIDE_DETAILS,
  GUIDE_ENTRIES,
  guideEntry,
  guideEntryForType,
  guideMistakes,
  guideSections,
  searchGuide,
  type GuideDepth,
  type GuideEntry,
  type GuideSection,
  type GuideSymbol,
} from '../guide';
import { hasCutaway, symbolPicture, withGuideComponent } from '../guide/symbolPicture';
import { getSelectedComponents, onSelectionChange } from '../interaction/selection';
import { createFloatingWindow, el } from './floatingWindow';
import { createGuideSetups } from './guideConfigurator';
import { saveGuidePdf } from './guidePdf';
import { createIcon } from './icons';
import { config53FromLegacy } from './valveConfigurator';

/**
 * The component guide: a window with every component in a list and a page about each - how it
 * works, its ports, its settings side by side, and what usually goes wrong (the texts are in
 * src/guide). A switch in its header chooses between an introduction and the in-depth text, which
 * adds background, worked examples and questions. The alternative the selected component has is
 * marked, and follows its settings. The valves' pages have a set-up to change, with the text for
 * exactly that valve; opened from a valve on the canvas, the changes can be applied to it.
 */

const STORAGE_KEY = 'pneugineer.guideWindow';
const DEPTH_KEY = 'pneugineer.guideDepth';

function loadDepth(): GuideDepth {
  try {
    return localStorage.getItem(DEPTH_KEY) === 'deep' ? 'deep' : 'intro';
  } catch {
    return 'intro';
  }
}

function storeDepth(depth: GuideDepth): void {
  try {
    localStorage.setItem(DEPTH_KEY, depth);
  } catch {
    // Storage unavailable: the choice still holds while the window is open.
  }
}

/** `text` with its **bold** parts as <b>. */
export function rich(text: string): Array<Node | string> {
  // A figure and its unit stay on one line.
  const kept = text.replace(
    /(\d) (?=(?:N|mm|cm|kg|bar|V|W|A|l|Nl|cm²|mm²|cm³|%)(?![\w²³]))/g,
    '$1\u00a0',
  );
  // So does a connection such as 1 → 4.
  const joined = kept.replace(/ → /g, '\u00a0→\u00a0');
  return joined.split('**').map((part, i) => (i % 2 === 1 ? el('b', '', part) : part));
}

/** A component's settings as the guide compares them: the fixed 5/2 and 5/3 types in the terms of
 * the configurable valve each amounts to. */
function comparable(type: string, snap: Record<string, unknown>): Record<string, unknown> {
  const cfg52 = configFromLegacy(type, snap);
  const cfg53 = config53FromLegacy(type, snap);
  if (cfg52) return { pilotSupply: 'none', ...cfg52, positions: 2 };
  if (cfg53) return { pilotSupply: 'none', ...cfg53, positions: 3 };
  return snap;
}

interface MarkedCard {
  card: HTMLElement;
  tag: HTMLElement;
  keys: string[];
  settings: Record<string, unknown>;
}

export function renderTable(head: string[], rows: string[][]): HTMLElement {
  const table = el('table', 'guideTable');
  const tr = el('tr');
  for (const h of head) tr.append(el('th', '', ...rich(h)));
  table.append(el('thead', '', tr));
  const body = el('tbody');
  for (const row of rows) {
    const r = el('tr');
    row.forEach((cell, i) => {
      r.append(i === 0 ? el('td', '', el('b', '', ...rich(cell))) : el('td', '', ...rich(cell)));
    });
    body.append(r);
  }
  table.append(body);
  return table;
}

function renderSection(
  section: GuideSection,
  marked: MarkedCard[],
  level: 'h3' | 'h4' = 'h3',
): HTMLElement {
  const box = el('section', '', el(level, '', section.heading));
  for (const p of section.paragraphs ?? []) box.append(el('p', '', ...rich(p)));
  if (section.list) {
    box.append(el('ul', '', ...section.list.map((item) => el('li', '', ...rich(item)))));
  }
  if (section.table) box.append(renderTable(section.table.head, section.table.rows));
  if (section.variants) {
    const cards = el('div', 'guideCards');
    for (const v of section.variants) {
      const tag = el('span', 'guideTag', 'Selected component');
      tag.hidden = true;
      const card = el('div', 'guideCard');
      if (v.symbol) card.append(symbolPicture(v.symbol, v.view));
      card.append(el('b', 'guideCardTitle', v.title), tag, el('p', '', ...rich(v.text)));
      cards.append(card);
      if (section.compare && v.symbol) {
        const { symbol } = v;
        marked.push({
          card,
          tag,
          // A 5/2 and a 5/3 with the same ends are still two alternatives.
          keys: [...section.compare, 'positions'],
          settings: withGuideComponent(symbol, 'symbol', (c) =>
            comparable(symbol.type, c.snapshot()),
          ),
        });
      }
    }
    box.append(cards);
  }
  for (const p of section.after ?? []) box.append(el('p', '', ...rich(p)));
  return box;
}

/** The symbol, and beside it the inside of the real part where there is a drawing of it. */
function renderPictures(symbol: GuideSymbol | undefined): HTMLElement | null {
  if (!symbol) return null;
  const figure = (caption: string, pic: SVGSVGElement): HTMLElement =>
    el('figure', '', pic, el('figcaption', '', caption));
  const row = el('div', 'guideFigures', figure('Symbol', symbolPicture(symbol)));
  if (hasCutaway(symbol)) {
    row.append(figure('Inside (cutaway view)', symbolPicture(symbol, 'cutaway')));
  }
  return row;
}

/** Questions to check oneself with, each answer behind a click. */
function renderQuestions(questions: Array<[string, string]>): HTMLElement {
  const box = el('section', '', el('h3', '', 'Check yourself'));
  for (const [question, answer] of questions) {
    box.append(
      el('details', 'guideQuestion', el('summary', '', question), el('p', '', ...rich(answer))),
    );
  }
  return box;
}

interface GuideWindow {
  /** Turns to a page; `comp` is the component it was opened from, if any. */
  open(id: string, comp: Component | null): void;
  focus(): void;
  refresh(): void;
}

let open: GuideWindow | null = null;
let listening = false;

/** Opens the guide - at the page about `target`, a component on the canvas or a type of
 * component, if given - or turns the window already open to that page. */
export function openComponentGuide(target?: string | Component): void {
  const selected = getSelectedComponents();
  const wanted = target ?? (selected.length === 1 ? (selected[0] as Component) : undefined);
  const comp = typeof wanted === 'object' ? wanted : null;
  const entry =
    wanted === undefined
      ? undefined
      : guideEntryForType(typeof wanted === 'string' ? wanted : wanted.type);
  if (open) {
    if (entry) open.open(entry.id, comp);
    open.focus();
    return;
  }
  if (!listening) {
    listening = true;
    onSelectionChange(() => open?.refresh());
    appState.onChange(() => open?.refresh());
  }
  open = createWindow();
  open.open((entry ?? (GUIDE_ENTRIES[0] as GuideEntry)).id, comp);
  open.focus();
}

function createWindow(): GuideWindow {
  let current = '';
  let marked: MarkedCard[] = [];
  let depth = loadDepth();
  const setups = createGuideSetups();
  let setupBox: HTMLElement | null = null;

  const depthBtns = (
    [
      ['intro', 'Introduction', 'The basics of each component'],
      ['deep', 'In depth', 'Study material: background, examples and questions'],
    ] as const
  ).map(([value, label, title]) => {
    const btn = el('button', '', label);
    btn.type = 'button';
    btn.title = title;
    btn.addEventListener('click', () => setDepth(value));
    return { value, btn };
  });
  const depthGroup = el('div', 'guideDepth', ...depthBtns.map((d) => d.btn));
  depthGroup.setAttribute('role', 'group');
  depthGroup.setAttribute('aria-label', 'How much to read');
  const pdfBtn = el('button', 'guideHeaderBtn guidePdfBtn', createIcon('download'), 'PDF');
  pdfBtn.type = 'button';
  pdfBtn.title = 'Save this page as a PDF, as it is shown';
  pdfBtn.setAttribute('aria-label', 'Save this page as a PDF');
  pdfBtn.addEventListener('click', () => {
    pdfBtn.disabled = true;
    const title = guideEntry(current)?.title ?? 'Component guide';
    saveGuidePdf(page, title, depth === 'deep' ? 'In depth' : 'Introduction', GUIDE_CREDIT)
      .catch((err: unknown) => {
        window.alert(`Couldn't make the PDF: ${err instanceof Error ? err.message : err}`);
      })
      .finally(() => {
        pdfBtn.disabled = false;
      });
  });

  const search = el('input', 'libFilter');
  search.type = 'search';
  search.placeholder = 'Search the guide…';
  search.setAttribute('aria-label', 'Search the guide');
  const list = el('div', 'guideListItems');
  const nav = el('nav', 'guideList', search, list);
  nav.setAttribute('aria-label', 'Components');
  const page = el('article', 'guidePage');
  page.tabIndex = 0;

  const { win, dismiss } = createFloatingWindow({
    title: 'Component guide',
    storageKey: STORAGE_KEY,
    width: 1000,
    height: 760,
    controls: [depthGroup, pdfBtn],
    // Resizing can move the list above the page: keep the open page's name in sight.
    onResize: () => list.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest' }),
    mayClose: () => {
      if (!setups.pending()) return true;
      askToApply(dismiss);
      return false;
    },
    onClosed: () => {
      open = null;
    },
  });
  win.append(el('div', 'guideBody', nav, page), el('div', 'guideCredit', GUIDE_CREDIT));

  /** Asks whether the changes made in the guide are to be made on the canvas too, then goes on
   * with `then` - unless the answer is to go on reading. */
  function askToApply(then: () => void): void {
    const pending = setups.pending();
    if (!pending || win.querySelector('.guidePrompt')) return;
    const behind = [...win.children] as HTMLElement[];
    const button = (label: string, className: string, run: () => void): HTMLButtonElement => {
      const btn = el('button', className, label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        back();
        run();
      });
      return btn;
    };
    const apply = button('Apply', 'btn btnPrimary', () => {
      setups.apply();
      then();
    });
    const box = el(
      'div',
      'guidePromptBox',
      el('h2', '', `Apply the changes to ${pending.name}?`),
      renderTable(['Setting', 'Now', 'New'], pending.rows),
      ...lostNote(pending.lostPorts),
      el(
        'div',
        'guidePromptButtons',
        button('Keep reading', 'btn', () => page.focus()),
        button('Don’t apply', 'btn', () => {
          setups.discard();
          then();
        }),
        apply,
      ),
    );
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-label', `Apply the changes to ${pending.name}?`);
    const prompt = el('div', 'guidePrompt', box);
    function back(): void {
      prompt.remove();
      for (const part of behind) part.inert = false;
    }
    prompt.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      back();
      page.focus();
    });
    for (const part of behind) part.inert = true;
    win.append(prompt);
    apply.focus();
  }

  function lostNote(ports: string[]): HTMLElement[] {
    if (ports.length === 0) return [];
    const text =
      ports.length === 1
        ? `The tube on port ${ports[0]} will be removed.`
        : `The tubes on ports ${ports.join(' and ')} will be removed.`;
    return [el('p', 'guideWarning', text)];
  }

  /** The set-up of the valve the page is about, with the text for exactly that valve. */
  function renderSetup(): HTMLElement | null {
    const view = setups.view(current, depth);
    if (!view) return null;
    const box = el('section', 'guideSetup', el('h3', '', 'Set up the valve'));

    const bar = el('div', 'guideSetupBar');
    if (view.linkedTo === null) {
      bar.append(
        el('p', '', 'Choose, and read about exactly that valve. Nothing on the canvas changes.'),
      );
    } else {
      const pending = setups.pending();
      bar.append(
        el(
          'p',
          '',
          'Linked to ',
          el('b', '', view.linkedTo),
          pending ? ': changed here, not yet on the canvas.' : ' on the canvas.',
        ),
      );
      if (pending) {
        const undo = el('button', 'guideLink', 'Undo changes');
        undo.type = 'button';
        undo.addEventListener('click', () => {
          setups.discard();
          updateSetup();
        });
        const apply = el('button', 'guideLink guideLink--primary', `Apply to ${view.linkedTo}`);
        apply.type = 'button';
        apply.addEventListener('click', () => {
          setups.apply();
          updateSetup();
        });
        bar.append(undo, apply, ...lostNote(pending.lostPorts));
      }
    }

    const fields = el('div', 'guideFields');
    for (const f of view.fields) {
      const select = el('select');
      select.dataset.key = f.key;
      for (const [value, label] of f.options) select.append(new Option(label, value));
      select.value = view.cfg[f.key] ?? '';
      select.addEventListener('change', () => {
        setups.set(current, f.key, select.value);
        updateSetup(f.key);
      });
      fields.append(el('label', '', el('span', '', f.label), select));
    }

    box.append(bar, fields);
    const pictures = renderPictures(view.symbol);
    if (pictures) box.append(pictures);
    box.append(el('h4', 'guideSetupTitle', view.text.title));
    for (const p of view.text.intro) box.append(el('p', '', ...rich(p)));
    for (const section of view.text.sections) box.append(renderSection(section, [], 'h4'));
    return box;
  }

  /** Draws the set-up anew after a change, keeping the reader's place and the field in hand. */
  function updateSetup(field?: string): void {
    const next = renderSetup();
    if (!setupBox || !next) return;
    const scrolled = page.scrollTop;
    const focused = field ?? (document.activeElement as HTMLElement | null)?.dataset.key;
    const hadFocus = setupBox.contains(document.activeElement);
    setupBox.replaceWith(next);
    setupBox = next;
    page.scrollTop = scrolled;
    if (field || hadFocus) {
      (next.querySelector<HTMLElement>(`select[data-key="${focused}"]`) ?? page).focus({
        preventScroll: true,
      });
    }
  }

  function renderList(): void {
    const query = search.value.trim();
    const entries = searchGuide(query, depth);
    list.replaceChildren();
    let category = '';
    for (const entry of entries) {
      // Grouped as the library is; a search lists the best matches first instead.
      if (!query && entry.category !== category) {
        category = entry.category;
        list.append(el('div', 'guideListCategory', category));
      }
      const btn = el('button', 'guideListItem', entry.title);
      btn.type = 'button';
      if (entry.id === current) btn.setAttribute('aria-current', 'page');
      btn.addEventListener('click', () => show(entry.id));
      list.append(btn);
    }
    if (entries.length > 0) return;
    list.append(el('p', 'guideListEmpty', 'Nothing found.'));
    if (depth === 'intro' && searchGuide(query, 'deep').length > 0) {
      const more = el('button', 'guideLink', 'Search in depth');
      more.type = 'button';
      more.addEventListener('click', () => setDepth('deep'));
      list.append(more);
    }
  }

  function refreshMarks(): void {
    const selected = getSelectedComponents();
    const comp = selected.length === 1 ? (selected[0] as Component) : null;
    const about = comp !== null && guideEntryForType(comp.type)?.id === current;
    const settings = about ? comparable(comp.type, comp.snapshot()) : null;
    for (const m of marked) {
      const same = settings !== null && m.keys.every((k) => settings[k] === m.settings[k]);
      m.card.classList.toggle('guideCard--current', same);
      m.tag.hidden = !same;
    }
  }

  /** Switches between the introduction and the in-depth text, staying at the section being read. */
  function setDepth(next: GuideDepth): void {
    if (next === depth) return;
    const top = page.getBoundingClientRect().top;
    const reading = [...page.querySelectorAll('h3, h4')]
      .filter((h) => h.getBoundingClientRect().top - top < page.clientHeight / 3)
      .map((h) => h.textContent)
      .reverse();
    const scrolled = page.scrollTop > 0;
    depth = next;
    storeDepth(depth);
    show(current);
    if (!scrolled) return;
    // Its own heading, or the nearest one before it that the other text has too.
    const headings = [...page.querySelectorAll('h3, h4')];
    for (const text of reading) {
      const h = headings.find((other) => other.textContent === text);
      if (h) {
        h.scrollIntoView?.({ block: 'start' });
        break;
      }
    }
  }

  /** Links to a long page's sections. */
  function renderContents(headings: HTMLElement[]): HTMLElement {
    const links = el('ul');
    for (const h of headings) {
      const btn = el('button', 'guideContentsLink', h.textContent ?? '');
      btn.type = 'button';
      btn.addEventListener('click', () => h.scrollIntoView?.({ block: 'start' }));
      links.append(el('li', '', btn));
    }
    const box = el('nav', 'guideContents', el('b', '', 'On this page'), links);
    box.setAttribute('aria-label', 'On this page');
    return box;
  }

  function show(id: string): void {
    const entry = guideEntry(id);
    if (!entry) return;
    current = id;
    marked = [];
    const parts: Node[] = [el('h2', '', entry.title)];
    for (const p of entry.intro) parts.push(el('p', 'guideIntro', ...rich(p)));
    const setup = renderSetup();
    // The set-up has pictures of its own.
    const pictures = setup ? null : renderPictures(entry.symbol);
    if (pictures) parts.push(pictures);
    if (setup) parts.push(setup);
    if (entry.ports) {
      parts.push(
        el('section', '', el('h3', '', 'Ports'), renderTable(['Port', 'Use'], entry.ports)),
      );
    }
    for (const section of guideSections(entry, depth)) parts.push(renderSection(section, marked));
    const mistakes = guideMistakes(entry, depth);
    if (mistakes.length > 0) {
      const box = el('section', '', el('h3', '', 'Common mistakes'));
      for (const [title, text] of mistakes) {
        box.append(el('div', 'guideMistake', el('b', '', title), el('p', '', ...rich(text))));
      }
      parts.push(box);
    }
    const questions = depth === 'deep' ? GUIDE_DETAILS[id]?.questions : undefined;
    if (questions) parts.push(renderQuestions(questions));
    if (depth === 'intro' && GUIDE_DETAILS[id]) {
      const more = el('button', 'guideLink', 'Read more in depth');
      more.type = 'button';
      more.addEventListener('click', () => {
        setDepth('deep');
        page.scrollTop = 0;
        page.focus();
      });
      parts.push(el('div', 'guideMore', more));
    }
    if (entry.related) {
      const links = el('div', 'guideRelated');
      for (const other of entry.related) {
        const target = guideEntry(other);
        if (!target) continue;
        const btn = el('button', 'guideLink', target.title);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          show(other);
          page.focus();
        });
        links.append(btn);
      }
      parts.push(el('section', '', el('h3', '', 'Read next'), links));
    }
    if (depth === 'deep') {
      const headings = parts.flatMap((p) => [...(p as HTMLElement).querySelectorAll('h3')]);
      parts.splice(1 + entry.intro.length + (pictures ? 1 : 0), 0, renderContents(headings));
    }
    for (const d of depthBtns) d.btn.setAttribute('aria-pressed', String(d.value === depth));
    page.replaceChildren(...parts);
    page.scrollTop = 0;
    setupBox = setup;
    refreshMarks();
    renderList();
    list.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest' });
  }

  search.addEventListener('input', renderList);
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') list.querySelector<HTMLButtonElement>('.guideListItem')?.click();
  });

  return {
    open(id, comp) {
      const turn = (): void => {
        setups.link(comp, id);
        show(id);
      };
      // Already about this one: its changes stay.
      if (comp && setups.linkedComponent() === comp) show(id);
      else if (setups.pending()) askToApply(turn);
      else turn();
    },
    focus: () => {
      if (!win.querySelector('.guidePrompt')) page.focus();
    },
    refresh() {
      if (setups.refresh()) updateSetup();
      refreshMarks();
    },
  };
}

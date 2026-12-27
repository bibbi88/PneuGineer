import { appState } from '../app/AppState';
import { configFromLegacy } from '../components/valve52Configurable';
import type { Component } from '../core/types';
import {
  GUIDE_CREDIT,
  GUIDE_DETAILS,
  GUIDE_ENTRIES,
  guideEntry,
  guideEntryForType,
  guideSections,
  searchGuide,
  type GuideDepth,
  type GuideEntry,
  type GuideSection,
} from '../guide';
import { hasCutaway, symbolPicture, withGuideComponent } from '../guide/symbolPicture';
import { getSelectedComponents, onSelectionChange } from '../interaction/selection';
import { createIcon } from './icons';
import { config53FromLegacy } from './valveConfigurator';

/**
 * The component guide: a window with every component in a list and a page about each - how it
 * works, its ports, its settings side by side, and what usually goes wrong (the texts are in
 * src/guide). A switch in its header chooses between an introduction and the in-depth text, which
 * adds background, worked examples and questions. It floats over the canvas without blocking it, so a circuit can be built or run
 * while reading; it can be moved, resized from any edge and made full size, and opens again where
 * it was. The alternative the selected component has is marked, and follows its settings.
 */

const STORAGE_KEY = 'pneugineer.guideWindow';
const DEPTH_KEY = 'pneugineer.guideDepth';
const MIN_W = 340;
const MIN_H = 260;
const DEFAULT_W = 1000;
const DEFAULT_H = 760;
/** Kept between the window and the edges of the browser window, px. */
const MARGIN = 8;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function clampRect(r: Rect): Rect {
  const maxW = Math.max(MIN_W, window.innerWidth - MARGIN * 2);
  const maxH = Math.max(MIN_H, window.innerHeight - MARGIN * 2);
  const w = Math.min(maxW, Math.max(MIN_W, r.w));
  const h = Math.min(maxH, Math.max(MIN_H, r.h));
  return {
    w,
    h,
    x: Math.max(MARGIN, Math.min(r.x, window.innerWidth - w - MARGIN)),
    y: Math.max(MARGIN, Math.min(r.y, window.innerHeight - h - MARGIN)),
  };
}

function defaultRect(): Rect {
  return clampRect({
    w: DEFAULT_W,
    h: DEFAULT_H,
    x: (window.innerWidth - DEFAULT_W) / 2,
    y: (window.innerHeight - DEFAULT_H) / 2,
  });
}

function loadRect(): Rect {
  try {
    const r = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Rect | null;
    if (r && [r.x, r.y, r.w, r.h].every(Number.isFinite)) return clampRect(r);
  } catch {
    // Nothing usable stored: the default.
  }
  return defaultRect();
}

function storeRect(r: Rect): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(r));
  } catch {
    // Storage unavailable: the size still holds while the window is open.
  }
}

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

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

/** `text` with its **bold** parts as <b>. */
function rich(text: string): Array<Node | string> {
  // A figure and its unit stay on one line.
  const kept = text.replace(
    /(\d) (?=(?:N|mm|cm|kg|bar|V|W|A|l|Nl|cm²|mm²|cm³|%)(?![\w²³]))/g,
    '$1\u00a0',
  );
  return kept.split('**').map((part, i) => (i % 2 === 1 ? el('b', '', part) : part));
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

function renderTable(head: string[], rows: string[][]): HTMLElement {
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

function renderSection(section: GuideSection, marked: MarkedCard[]): HTMLElement {
  const box = el('section', '', el('h3', '', section.heading));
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
function renderPictures(entry: GuideEntry): HTMLElement | null {
  if (!entry.symbol) return null;
  const figure = (caption: string, pic: SVGSVGElement): HTMLElement =>
    el('figure', '', pic, el('figcaption', '', caption));
  const row = el('div', 'guideFigures', figure('Symbol', symbolPicture(entry.symbol)));
  if (hasCutaway(entry.symbol)) {
    row.append(figure('Inside (cutaway view)', symbolPicture(entry.symbol, 'cutaway')));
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
  show(id: string): void;
  focus(): void;
  refreshMarks(): void;
}

let open: GuideWindow | null = null;
let listening = false;

/** Opens the guide - at the page about components of `type`, if given - or turns the window
 * already open to that page. */
export function openComponentGuide(type?: string): void {
  const selected = getSelectedComponents();
  const wanted = type ?? (selected.length === 1 ? (selected[0] as Component).type : undefined);
  const entry = wanted === undefined ? undefined : guideEntryForType(wanted);
  if (open) {
    if (entry) open.show(entry.id);
    open.focus();
    return;
  }
  if (!listening) {
    listening = true;
    onSelectionChange(() => open?.refreshMarks());
    appState.onChange(() => open?.refreshMarks());
  }
  open = createWindow((entry ?? (GUIDE_ENTRIES[0] as GuideEntry)).id);
  open.focus();
}

function createWindow(firstId: string): GuideWindow {
  let rect = loadRect();
  let fullSize = false;
  let current = '';
  let marked: MarkedCard[] = [];
  let depth = loadDepth();

  const win = el('div', 'guideWindow');
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', 'Component guide');
  win.tabIndex = -1;

  const sizeBtn = el('button', 'guideHeaderBtn');
  sizeBtn.type = 'button';
  sizeBtn.append(createIcon('fit'));
  const closeBtn = el('button', 'guideHeaderBtn', '✕');
  closeBtn.type = 'button';
  closeBtn.title = 'Close (Esc)';
  closeBtn.setAttribute('aria-label', 'Close');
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
  const header = el(
    'div',
    'guideHeader',
    el('h2', '', 'Component guide'),
    depthGroup,
    sizeBtn,
    closeBtn,
  );
  header.title = 'Drag to move, double-click for full size';

  const search = el('input', 'libFilter');
  search.type = 'search';
  search.placeholder = 'Search the guide…';
  search.setAttribute('aria-label', 'Search the guide');
  const list = el('div', 'guideListItems');
  const nav = el('nav', 'guideList', search, list);
  nav.setAttribute('aria-label', 'Components');
  const page = el('article', 'guidePage');
  page.tabIndex = 0;
  win.append(header, el('div', 'guideBody', nav, page), el('div', 'guideCredit', GUIDE_CREDIT));

  function applyRect(): void {
    const r = fullSize
      ? clampRect({ x: MARGIN, y: MARGIN, w: window.innerWidth, h: window.innerHeight })
      : rect;
    win.style.left = `${r.x}px`;
    win.style.top = `${r.y}px`;
    win.style.width = `${r.w}px`;
    win.style.height = `${r.h}px`;
    const label = fullSize ? 'Back to the earlier size' : 'Full size';
    sizeBtn.title = label;
    sizeBtn.setAttribute('aria-label', label);
    sizeBtn.setAttribute('aria-pressed', String(fullSize));
  }
  function toggleFullSize(): void {
    fullSize = !fullSize;
    applyRect();
  }

  /** Follows the pointer from a press on `handle`: `move` gets the distance so far and the
   * rectangle at the start. */
  function onDrag(handle: HTMLElement, move: (dx: number, dy: number, from: Rect) => Rect): void {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || (e.target as Element).closest('button')) return;
      e.preventDefault();
      // From full size, a drag starts at the size it is seen at.
      const from = fullSize
        ? clampRect({ x: MARGIN, y: MARGIN, w: window.innerWidth, h: window.innerHeight })
        : { ...rect };
      let moved = false;
      handle.setPointerCapture(e.pointerId);
      const onMove = (ev: PointerEvent): void => {
        const dx = ev.clientX - e.clientX;
        const dy = ev.clientY - e.clientY;
        if (!moved && Math.hypot(dx, dy) < 3) return;
        moved = true;
        fullSize = false;
        rect = clampRect(move(dx, dy, from));
        applyRect();
      };
      const onEnd = (): void => {
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onEnd);
        handle.removeEventListener('pointercancel', onEnd);
        if (!moved) return;
        storeRect(rect);
        // Resizing can move the list above the page: keep the open page's name in sight.
        list.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest' });
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onEnd);
      handle.addEventListener('pointercancel', onEnd);
    });
  }

  onDrag(header, (dx, dy, from) => ({ ...from, x: from.x + dx, y: from.y + dy }));
  for (const side of ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw']) {
    const handle = el('div', `guideResize guideResize--${side}`);
    onDrag(handle, (dx, dy, from) => {
      const r = { ...from };
      // The opposite edge stays put, also when the window can't get any smaller or larger.
      if (side.includes('e')) r.w = Math.min(from.w + dx, window.innerWidth - from.x - MARGIN);
      if (side.includes('s')) r.h = Math.min(from.h + dy, window.innerHeight - from.y - MARGIN);
      if (side.includes('w')) {
        r.w = Math.max(MIN_W, Math.min(from.w - dx, from.x + from.w - MARGIN));
        r.x = from.x + from.w - r.w;
      }
      if (side.includes('n')) {
        r.h = Math.max(MIN_H, Math.min(from.h - dy, from.y + from.h - MARGIN));
        r.y = from.y + from.h - r.h;
      }
      return r;
    });
    win.append(handle);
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
    const reading = [...page.querySelectorAll('h3')]
      .filter((h) => h.getBoundingClientRect().top - top < page.clientHeight / 3)
      .map((h) => h.textContent)
      .reverse();
    const scrolled = page.scrollTop > 0;
    depth = next;
    storeDepth(depth);
    show(current);
    if (!scrolled) return;
    // Its own heading, or the nearest one before it that the other text has too.
    const headings = [...page.querySelectorAll('h3')];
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
    const pictures = renderPictures(entry);
    if (pictures) parts.push(pictures);
    if (entry.ports) {
      parts.push(
        el('section', '', el('h3', '', 'Ports'), renderTable(['Port', 'Use'], entry.ports)),
      );
    }
    for (const section of guideSections(entry, depth)) parts.push(renderSection(section, marked));
    if (entry.mistakes) {
      const box = el('section', '', el('h3', '', 'Common mistakes'));
      for (const [title, text] of entry.mistakes) {
        box.append(el('div', 'guideMistake', el('b', '', title), el('p', '', ...rich(text))));
      }
      parts.push(box);
    }
    const questions = depth === 'deep' ? GUIDE_DETAILS[id]?.questions : undefined;
    if (questions) parts.push(renderQuestions(questions));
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
    refreshMarks();
    renderList();
    list.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest' });
  }

  function onWindowResize(): void {
    rect = clampRect(rect);
    applyRect();
  }
  function close(): void {
    win.remove();
    window.removeEventListener('resize', onWindowResize);
    open = null;
  }

  search.addEventListener('input', renderList);
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') list.querySelector<HTMLButtonElement>('.guideListItem')?.click();
  });
  sizeBtn.addEventListener('click', toggleFullSize);
  header.addEventListener('dblclick', (e) => {
    if (!(e.target as Element).closest('button')) toggleFullSize();
  });
  closeBtn.addEventListener('click', close);
  // Keys pressed while reading are the guide's: the arrows scroll it rather than nudge the
  // selected component, and Ctrl+C copies its text.
  win.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') close();
  });
  win.addEventListener('copy', (e) => e.stopPropagation());
  window.addEventListener('resize', onWindowResize);

  applyRect();
  document.body.appendChild(win);
  show(firstId);
  return { show, focus: () => page.focus(), refreshMarks };
}

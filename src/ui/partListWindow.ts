import { appState } from '../app/AppState';
import {
  addOwnRow,
  buildBom,
  describeHose,
  describePart,
  diagramName,
  editRow,
  hasPart,
  hoseName,
  isHose,
  type BomRow,
} from '../bom/bom';
import { decodeText, readTable } from '../bom/csv';
import {
  ARTICLE_FIELDS,
  articleAsPart,
  findArticles,
  guessColumns,
  keepList,
  partLists,
  readArticles,
  rememberedColumns,
  removeList,
  type Article,
  type ArticleField,
  type ColumnMap,
  type PartList,
} from '../bom/partLists';
import { readHose, readPart, type PartInfo } from '../bom/partInfo';
import type { Component, ComponentId, Connection } from '../core/types';
import { onSelectionChange } from '../interaction/selection';
import { createFloatingWindow, el } from './floatingWindow';
import { showToast } from './toast';

/**
 * The user's parts lists: importing them from files, and choosing articles from them - for what is
 * selected in the diagram, for a row of the bill of materials, or as rows of their own.
 */

/** What an article is chosen for: parts of the diagram, the silencers, or the list's own row with
 * that index. */
export type PartTarget = { ids: ComponentId[] } | 'silencers' | { own: number } | null;

const LABELS: Record<ArticleField, string> = {
  orderCode: 'Order code',
  description: 'Description',
  manufacturer: 'Manufacturer',
  note: 'Note',
};
const MAX_SHOWN = 100;
const MAX_FILE = 50_000_000;

interface Resolved {
  label: string;
  /** The article it has now. */
  part: PartInfo | undefined;
  apply(change: ReturnType<typeof articleAsPart>): void;
}

const isPicked = (c: Component): boolean => appState.selectedComponents.has(c.id) && hasPart(c);

/** What is selected in the diagram, where that can have an article. */
function selectedTarget(): PartTarget {
  const ids = appState.components.filter(isPicked).map((c) => c.id);
  const hose = appState.connections.find((c) => c.id === appState.selectedConnectionId);
  if (hose && isHose(hose)) ids.push(hose.id);
  return ids.length > 0 ? { ids } : null;
}

/** `target` as it is now: parts may have been deleted since it was chosen. */
function resolve(target: PartTarget): Resolved | null {
  if (!target) return null;
  if (target === 'silencers' || 'own' in target) {
    const row = buildBom().find((r: BomRow) =>
      target === 'silencers'
        ? r.source.kind === 'silencers'
        : r.source.kind === 'own' && r.source.row === appState.bom.rows[target.own],
    );
    if (!row) return null;
    return {
      label: target === 'silencers' ? 'the silencers' : row.description || 'the new row',
      part: row,
      apply: (change) => editRow(row, change),
    };
  }
  const comps = appState.components.filter((c) => target.ids.includes(c.id));
  const hoses = appState.connections.filter((c) => target.ids.includes(c.id));
  const all: Array<Component | Connection> = [...comps, ...hoses];
  if (all.length === 0) return null;
  const names = [
    ...comps.map((c) => {
      const name = diagramName(c);
      return name ? `${describePart(c)} (${name})` : describePart(c);
    }),
    ...hoses.map((c) => `${describeHose(c.hose)}, ${hoseName(c)}`),
  ];
  return {
    label:
      names.length > 3
        ? `${names.slice(0, 2).join('; ')} and ${names.length - 2} more`
        : names.join('; '),
    part: comps[0]?.part ?? hoses[0]?.hose,
    apply: (change) => {
      for (const c of comps) c.part = readPart({ ...c.part, ...change });
      for (const c of hoses) c.hose = readHose({ ...c.hose, ...change });
      appState.markDirty();
    },
  };
}

const button = (text: string, run: () => void, title = ''): HTMLButtonElement => {
  const b = el('button', 'btn', text);
  b.type = 'button';
  b.title = title;
  b.addEventListener('click', run);
  return b;
};
const headRow = (...labels: string[]): HTMLElement =>
  el('thead', '', el('tr', '', ...labels.map((l) => el('th', '', l))));
const count = (n: number): string => `${n.toLocaleString('en-GB')} article${n === 1 ? '' : 's'}`;

function pickFile(): Promise<File | null> {
  return new Promise((done) => {
    const input = el('input');
    input.type = 'file';
    input.accept = '.csv,.txt,.tsv,text/csv,text/plain';
    input.addEventListener('change', () => done(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => done(null));
    input.click();
  });
}

let open: { focus(): void; aim(target: PartTarget): void; refresh(): void } | null = null;
let listening = false;

/** Opens the parts lists, to choose an article for `target` - or whatever gets selected. */
export function openPartListWindow(target: PartTarget = selectedTarget()): void {
  if (open) {
    open.aim(target);
    open.focus();
    return;
  }
  if (!listening) {
    listening = true;
    onSelectionChange(() => {
      const selected = selectedTarget();
      if (selected) open?.aim(selected);
    });
    appState.onChange(() => open?.refresh());
  }

  const { win, raise } = createFloatingWindow({
    title: 'Parts lists',
    storageKey: 'pneugineer.partListWindow',
    width: 900,
    height: 660,
    onClosed: () => {
      open = null;
    },
  });
  const body = el('div', 'bomBody partBody');
  win.append(body);

  let lists: PartList[] = [];

  // ---------------------------------------------------------------- choosing
  const search = el('input', 'bomField partSearch');
  search.type = 'search';
  search.placeholder = 'Search order code, description, manufacturer…';
  search.setAttribute('aria-label', 'Search the parts lists');
  const which = el('select');
  which.setAttribute('aria-label', 'Which list');
  const forText = el('p', 'partTarget');
  const results = el('tbody');
  const table = el(
    'table',
    'bomTable',
    headRow('Order code', 'Description', 'Manufacturer', 'Note', ''),
    results,
  );
  const found = el('p', 'bomHint');
  const yours = el('div', 'partLists');
  const importBtn = button('Import list…', () => void importFile());
  const choosing = el(
    'div',
    '',
    forText,
    el('div', 'bomBar', search, which, importBtn),
    table,
    found,
    yours,
  );

  /** The buttons and the mark at each result, which depend on what it's for. */
  let marks: Array<() => void> = [];

  function resultRow(article: Article): HTMLElement {
    const use = button('Use', () => {
      const now = resolve(target);
      if (!now) return;
      now.apply(articleAsPart(article));
      showToast(`${article.orderCode ?? article.description ?? ''} set for ${now.label}`);
    });
    const add = button(
      'Add row',
      () => {
        addOwnRow(articleAsPart(article));
        showToast('Added to the bill of materials as a row of its own');
      },
      'Adds it to the bill of materials as a row of its own',
    );
    const tr = el(
      'tr',
      '',
      ...ARTICLE_FIELDS.map((f) => el('td', '', article[f] ?? '')),
      el('td', 'partUse', use, add),
    );
    marks.push(() => {
      const now = resolve(target);
      use.disabled = !now;
      const same =
        Boolean(now && article.orderCode) &&
        now?.part?.orderCode === article.orderCode &&
        (now?.part?.manufacturer ?? '') === (article.manufacturer ?? '');
      tr.classList.toggle('partChosen', same);
    });
    return tr;
  }

  function showTarget(): void {
    const now = resolve(target);
    forText.replaceChildren(
      ...(now
        ? ['Choose an article for ', el('b', '', now.label), '.']
        : [
            'Select a part in the diagram to choose its article, or add articles as rows of ' +
              'their own.',
          ]),
    );
    for (const mark of marks) mark();
  }

  function showResults(): void {
    marks = [];
    const from = which.value ? lists.filter((l) => l.name === which.value) : lists;
    const { articles, total } = findArticles(from, search.value, MAX_SHOWN);
    results.replaceChildren(...articles.map(resultRow));
    table.hidden = articles.length === 0;
    found.textContent =
      lists.length === 0
        ? 'No lists yet. Import one from a CSV file: an export from a manufacturer’s shop or your ' +
          'stock system, or a spreadsheet of your own saved as CSV. It needs a column with order ' +
          'codes or descriptions; which column is what, you choose next.'
        : total > articles.length
          ? `${count(total)} found, the first ${articles.length} shown.`
          : `${count(total)} found.`;
    showTarget();
  }

  function showLists(): void {
    const chosen = which.value;
    which.replaceChildren(new Option('All lists', ''), ...lists.map((l) => new Option(l.name)));
    which.value = lists.some((l) => l.name === chosen) ? chosen : '';
    which.hidden = lists.length < 2;
    search.disabled = lists.length === 0;
    yours.replaceChildren(
      ...(lists.length > 0
        ? [
            el('h3', '', 'Your lists'),
            el(
              'ul',
              '',
              ...lists.map((l) => {
                const remove = el('button', 'inspectorRemoveBtn', '✕');
                remove.type = 'button';
                remove.title = `Remove ${l.name}`;
                remove.setAttribute('aria-label', `Remove ${l.name}`);
                remove.addEventListener('click', () => {
                  if (
                    !window.confirm(`Remove the list "${l.name}"? Parts that use it keep theirs.`)
                  )
                    return;
                  void removeList(l.name).then(reload);
                });
                const when = new Date(l.at).toLocaleDateString();
                return el('li', '', `${l.name} – ${count(l.articles.length)}, ${when}`, remove);
              }),
            ),
          ]
        : []),
      el('p', 'bomHint', 'The lists are kept on this computer only.'),
    );
  }

  async function reload(): Promise<void> {
    lists = await partLists();
    showLists();
    showResults();
  }

  let waiting: ReturnType<typeof setTimeout> | undefined;
  search.addEventListener('input', () => {
    clearTimeout(waiting);
    waiting = setTimeout(showResults, 120);
  });
  which.addEventListener('change', showResults);

  // --------------------------------------------------------------- importing
  async function importFile(): Promise<void> {
    const file = await pickFile();
    if (!file) return;
    try {
      if (file.size > MAX_FILE) throw new Error('The file is larger than 50 MB.');
      const rows = readTable(decodeText(new Uint8Array(await file.arrayBuffer())));
      if (rows.length === 0) throw new Error('There is nothing in the file.');
      showImport(file.name, rows, (await rememberedColumns(rows)) ?? guessColumns(rows));
    } catch (err) {
      window.alert(`Couldn't import ${file.name}: ${err instanceof Error ? err.message : err}`);
    }
  }

  function showImport(fileName: string, rows: string[][], map: ColumnMap): void {
    const name = el('input');
    name.type = 'text';
    name.value = fileName.replace(/\.[^.]+$/, '');
    const replaces = el('p', 'bomHint');
    const maker = el('input');
    maker.type = 'text';
    maker.value = map.manufacturer;
    maker.addEventListener('input', () => {
      map.manufacturer = maker.value;
      preview();
    });

    const headings = el('select');
    headings.append(new Option('The file has no headings', '-1'));
    rows.slice(0, 15).forEach((row, i) => {
      const text = row.filter(Boolean).join(' | ');
      const short = text.length > 60 ? `${text.slice(0, 59)}…` : text;
      headings.append(new Option(`Row ${i + 1}: ${short}`, String(i)));
    });
    headings.value = String(map.headings);
    headings.addEventListener('change', () => {
      map.headings = Number(headings.value);
      fillColumns();
      preview();
    });

    const width = rows.slice(0, 200).reduce((w, r) => Math.max(w, r.length), 0);
    const columns = ARTICLE_FIELDS.map((field) => {
      const select = el('select');
      select.addEventListener('change', () => {
        if (select.value === '') delete map.columns[field];
        else map.columns[field] = Number(select.value);
        preview();
      });
      return { field, select };
    });
    /** Each column by its heading and the first thing in it, to know it by. */
    function fillColumns(): void {
      for (const { field, select } of columns) {
        select.replaceChildren(new Option('Not in the file', ''));
        for (let i = 0; i < width; i++) {
          const title = rows[map.headings]?.[i] || `Column ${i + 1}`;
          const sample = rows.slice(map.headings + 1).find((r) => r[i])?.[i] ?? '';
          const eg = sample.length > 30 ? `${sample.slice(0, 29)}…` : sample;
          select.append(new Option(eg ? `${title} (${eg})` : title, String(i)));
        }
        const now = map.columns[field];
        select.value = now === undefined || now >= width ? '' : String(now);
      }
    }

    const sample = el('tbody');
    const summary = el('p', 'bomHint');
    let articles: Article[] = [];
    const keep = button('Import', () => void finish());
    function preview(): void {
      articles = readArticles(rows, map);
      sample.replaceChildren(
        ...articles
          .slice(0, 5)
          .map((a) => el('tr', '', ...ARTICLE_FIELDS.map((f) => el('td', '', a[f] ?? '')))),
      );
      summary.textContent =
        articles.length === 0
          ? 'Choose the column with the order codes or the descriptions.'
          : `${count(articles.length)}${articles.length > 5 ? ', the first 5 shown' : ''}.`;
      check();
    }
    function check(): void {
      const same = lists.some((l) => l.name === name.value.trim());
      replaces.textContent = same ? 'Replaces your list with the same name.' : '';
      keep.disabled = articles.length === 0 || name.value.trim() === '';
    }
    name.addEventListener('input', check);

    async function finish(): Promise<void> {
      keep.disabled = true;
      const list = { name: name.value.trim(), at: Date.now(), articles };
      const kept = await keepList(list, rows, map);
      body.replaceChildren(choosing);
      await reload();
      which.value = '';
      showToast(
        kept
          ? `${count(articles.length)} imported`
          : 'Imported, but the browser couldn’t keep the list: it is gone when you close the page',
      );
      search.focus();
    }

    const row = (label: string, field: HTMLElement): HTMLElement =>
      el('label', 'inspectorRow', el('span', '', label), field);
    body.replaceChildren(
      el(
        'div',
        'partImport',
        el('h3', '', `Import ${fileName}`),
        row('Name of the list', name),
        replaces,
        row('Headings', headings),
        ...columns.map(({ field, select }) => row(LABELS[field], select)),
        row('Manufacturer if not given', maker),
        el('table', 'bomTable', headRow(...ARTICLE_FIELDS.map((f) => LABELS[f])), sample),
        summary,
        el(
          'div',
          'bomBar',
          keep,
          button('Cancel', () => body.replaceChildren(choosing)),
        ),
      ),
    );
    fillColumns();
    preview();
    name.focus();
  }

  body.append(choosing);
  open = {
    focus: () => {
      raise();
      (search.disabled ? win : search).focus();
    },
    aim(next) {
      target = next;
      showTarget();
    },
    refresh: showTarget,
  };
  void reload().then(() => open?.focus());
}

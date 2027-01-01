import { readKept, writeKept } from '../persistence/docStore';
import type { PartInfo } from './partInfo';

/**
 * The user's own parts lists, imported from files: articles to choose from instead of typing
 * them. They are kept on this computer only, beside the open documents, and are in no project
 * file - a project has just the articles chosen in it.
 */

export const ARTICLE_FIELDS = ['orderCode', 'description', 'manufacturer', 'note'] as const;
export type ArticleField = (typeof ARTICLE_FIELDS)[number];
export type Article = Partial<Record<ArticleField, string>>;

/** How a file's columns are read. */
export interface ColumnMap {
  /** The row with the headings, from 0; -1 for none. */
  headings: number;
  /** Which column each field is in, from 0. */
  columns: Partial<Record<ArticleField, number>>;
  /** For the rows that name no manufacturer. */
  manufacturer: string;
}

export interface PartList {
  name: string;
  /** When it was imported, ms. */
  at: number;
  articles: Article[];
}

interface Kept {
  lists: PartList[];
  /** How files with the same headings were read last time. */
  maps: Array<{ headings: string; map: ColumnMap }>;
}

// ------------------------------------------------------------------ reading a file

/** Headings as they occur in exports in the languages around here, the most telling first. */
const HEADINGS: Record<ArticleField, string[]> = {
  orderCode: [
    ...['order code', 'ordering code', 'beställningskod', 'tilauskoodi', 'bestellcode'],
    ...['type code', 'typkod', 'typecode', 'order number', 'order no', 'beställningsnummer'],
    ...['best nr', 'bestellnummer', 'tilausnumero', 'part number', 'part no', 'article number'],
    ...['article no', 'artikelnummer', 'artikelnr', 'artikel nr', 'art nr', 'teilenummer'],
    ...['tuotenumero', 'tuotekoodi', 'product code', 'product number', 'produktkod'],
    ...['item number', 'item no', 'material number', 'sku', 'codice', 'référence', 'reference'],
    ...['model', 'code', 'kod', 'koodi', 'article', 'artikel'],
  ],
  description: [
    ...['description', 'beskrivning', 'benämning', 'bezeichnung', 'beschreibung', 'kuvaus'],
    ...['nimitys', 'nimike', 'tuotenimi', 'product name', 'produktnamn', 'designation'],
    ...['descrizione', 'désignation', 'name', 'namn', 'nimi', 'product', 'produkt', 'type', 'typ'],
  ],
  manufacturer: [
    ...['manufacturer', 'tillverkare', 'fabrikat', 'hersteller', 'valmistaja', 'brand', 'märke'],
    ...['merkki', 'maker', 'make', 'supplier', 'leverantör', 'toimittaja', 'vendor'],
  ],
  note: [
    'note',
    'notes',
    'anmärkning',
    'anm',
    'kommentar',
    'comment',
    'remark',
    'bemerkung',
    'huom',
  ],
};

const plain = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Which column each field is in, going by the headings. */
function matchHeadings(row: string[]): ColumnMap['columns'] {
  const cells = row.map(plain);
  const found: ColumnMap['columns'] = {};
  const used = new Set<number>();
  // The very heading first, for every field; then one that has it among other words.
  for (const exact of [true, false]) {
    for (const field of ARTICLE_FIELDS) {
      if (found[field] !== undefined) continue;
      for (const word of HEADINGS[field]) {
        const i = cells.findIndex(
          (c, n) =>
            !used.has(n) &&
            (exact ? c === word : word.length > 3 && ` ${c} `.includes(` ${word} `)),
        );
        if (i < 0) continue;
        found[field] = i;
        used.add(i);
        break;
      }
    }
  }
  return found;
}

/** A first idea of how to read `rows`: the headings may come after a few lines of other text. */
export function guessColumns(rows: string[][]): ColumnMap {
  let best: ColumnMap = { headings: -1, columns: {}, manufacturer: '' };
  rows.slice(0, 15).forEach((row, headings) => {
    const columns = matchHeadings(row);
    if (Object.keys(columns).length > Object.keys(best.columns).length) {
      best = { headings, columns, manufacturer: '' };
    }
  });
  const count = Object.keys(best.columns).length;
  if (count > 1 || (count === 1 && best.headings === 0)) return best;
  // No headings known: the first column is the code, the second what it is.
  const wide = Math.max(0, ...rows.slice(0, 15).map((r) => r.length));
  return {
    headings: -1,
    columns: { orderCode: 0, ...(wide > 1 ? { description: 1 } : {}) },
    manufacturer: '',
  };
}

const clean = (v: string | undefined): string =>
  (v ?? '')
    .replace(/\s+/g, ' ')
    // How a spreadsheet is told that a text isn't a formula (see bomTable.ts).
    .replace(/^'(?=[=+\-@])/, '')
    .trim()
    .slice(0, 200);

/** The articles in `rows`, each once. Rows with neither a code nor a description are none. */
export function readArticles(rows: string[][], map: ColumnMap): Article[] {
  const seen = new Set<string>();
  const out: Article[] = [];
  for (const row of rows.slice(map.headings + 1)) {
    const article: Article = {};
    for (const field of ARTICLE_FIELDS) {
      const column = map.columns[field];
      const value = column === undefined ? '' : clean(row[column]);
      if (value) article[field] = value;
    }
    if (!article.orderCode && !article.description) continue;
    const maker = article.manufacturer ?? clean(map.manufacturer);
    if (maker) article.manufacturer = maker;
    const key = JSON.stringify(ARTICLE_FIELDS.map((f) => article[f]));
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(article);
  }
  return out;
}

// ------------------------------------------------------------------------ keeping

const KEY = 'partLists';
const MAX_MAPS = 30;
let kept: Kept | null = null;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

async function load(): Promise<Kept> {
  const raw = await readKept(KEY);
  if (isObject(raw) && Array.isArray(raw.lists) && Array.isArray(raw.maps)) {
    kept = raw as unknown as Kept;
  }
  kept ??= { lists: [], maps: [] };
  return kept;
}

export async function partLists(): Promise<PartList[]> {
  return (await load()).lists;
}

/** Read afresh first, as another tab may have changed them. False if they couldn't be kept: they
 * are then there only until the page is closed. */
async function change(fn: (now: Kept) => Kept): Promise<boolean> {
  kept = fn(await load());
  return writeKept(KEY, kept);
}

const headingsKey = (rows: string[][], headings: number): string =>
  (rows[headings] ?? []).map(plain).join('|');

/** How a file with the same headings was read last time. */
export async function rememberedColumns(rows: string[][]): Promise<ColumnMap | null> {
  const { maps } = await load();
  for (let i = 0; i < Math.min(15, rows.length); i++) {
    const key = headingsKey(rows, i);
    const found = maps.find((m) => m.headings === key);
    if (found) return { ...found.map, headings: i };
  }
  return null;
}

/** Keeps the list, in place of one with the same name. */
export function keepList(list: PartList, rows: string[][], map: ColumnMap): Promise<boolean> {
  return change((now) => {
    const key = headingsKey(rows, map.headings);
    const maps = now.maps.filter((m) => m.headings !== key);
    if (key) maps.unshift({ headings: key, map });
    return {
      lists: [...now.lists.filter((l) => l.name !== list.name), list].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
      maps: maps.slice(0, MAX_MAPS),
    };
  });
}

export function removeList(name: string): Promise<boolean> {
  return change((now) => ({ ...now, lists: now.lists.filter((l) => l.name !== name) }));
}

// ---------------------------------------------------------------------- searching

const compact = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** What is searched in an article, worked out once. */
const searchable = new WeakMap<Article, { all: string; code: string }>();
function textOf(a: Article): { all: string; code: string } {
  let t = searchable.get(a);
  if (!t) {
    const code = compact(a.orderCode ?? '');
    const words = ARTICLE_FIELDS.map((f) => a[f] ?? '').join(' ');
    t = { all: `${words.toLowerCase()} ${code}`, code };
    searchable.set(a, t);
  }
  return t;
}

/** The articles that have every word of `query`, those whose code starts with it first: at most
 * `limit` of the `total` there are. A code is found with or without its dashes and spaces. */
export function findArticles(
  lists: PartList[],
  query: string,
  limit: number,
): { articles: Article[]; total: number } {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const code = compact(query);
  const ranks: Article[][] = [[], [], []];
  for (const { articles } of lists) {
    for (const a of articles) {
      const t = textOf(a);
      const inCode = code !== '' && t.code.includes(code);
      if (!inCode && !words.every((w) => t.all.includes(w))) continue;
      ranks[inCode ? (t.code.startsWith(code) ? 0 : 1) : 2]!.push(a);
    }
  }
  const total = ranks.reduce((n, r) => n + r.length, 0);
  return { articles: ranks.flat().slice(0, limit), total };
}

/** What choosing `a` writes to a part: all of the old article goes, except a note of the user's
 * own where the new one has none. */
export function articleAsPart(a: Article): Pick<PartInfo, ArticleField> {
  return {
    orderCode: a.orderCode ?? '',
    description: a.description ?? '',
    manufacturer: a.manufacturer ?? '',
    ...(a.note ? { note: a.note } : {}),
  };
}

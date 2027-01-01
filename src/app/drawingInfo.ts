/** What the page frame shows besides the project's details: the revision table and the logo. */

/** Where a table has been put on the sheet: how far its corner is from the sheet's same corner,
 * world px - so it stays by that corner when the table grows or the sheet changes size. */
export interface TablePlace {
  top: boolean;
  left: boolean;
  dx: number;
  dy: number;
}

/** A table on the page frame: whether it is drawn, and its place and width where the user has
 * changed them. */
export interface TableSettings {
  show: boolean;
  place?: TablePlace;
  width?: number;
  /** The widths of its columns, by their headings, once one of them has been changed: the
   * table is then as wide as they are together. */
  columns?: Record<string, number>;
}

export const REVISION_KEYS = ['rev', 'date', 'description', 'by', 'approved'] as const;
export type RevisionKey = (typeof REVISION_KEYS)[number];
/** One revision of the drawing; the date is ISO yyyy-mm-dd. */
export type Revision = Record<RevisionKey, string>;

export interface Revisions extends TableSettings {
  /** The oldest first. */
  rows: Revision[];
}

/** The logo in the title block: PneuGineer's own (undefined), or a picture as a data URL. */
export type Logo = string | undefined;

const MAX_ROWS = 500;
const MAX_TEXT = 300;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export function readPlacing(raw: Record<string, unknown>): Omit<TableSettings, 'show'> {
  const out: Omit<TableSettings, 'show'> = {};
  if (isObject(raw.place)) {
    const { top, left, dx, dy } = raw.place;
    if (typeof dx === 'number' && typeof dy === 'number' && Number.isFinite(dx + dy)) {
      out.place = { top: top === true, left: left === true, dx, dy };
    }
  }
  if (typeof raw.width === 'number' && raw.width > 0 && Number.isFinite(raw.width)) {
    out.width = raw.width;
  }
  if (isObject(raw.columns)) {
    const columns = Object.entries(raw.columns)
      .slice(0, 20)
      .filter((e): e is [string, number] => Number.isFinite(e[1]) && Number(e[1]) > 0);
    if (columns.length > 0) out.columns = Object.fromEntries(columns);
  }
  return out;
}

export const noRevisions = (): Revisions => ({ show: false, rows: [] });

export function cleanRevision(raw: Record<string, unknown>): Revision {
  const text = (key: RevisionKey): string => {
    const v = raw[key];
    return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT) : '';
  };
  return {
    rev: text('rev'),
    date: text('date'),
    description: text('description'),
    by: text('by'),
    approved: text('approved'),
  };
}

export function readRevisions(raw: unknown): Revisions {
  if (!isObject(raw)) return noRevisions();
  const rows = Array.isArray(raw.rows) ? raw.rows : [];
  return {
    show: raw.show === true,
    ...readPlacing(raw),
    rows: rows.filter(isObject).slice(0, MAX_ROWS).map(cleanRevision),
  };
}

/** For the project file: nothing at all while there are none. */
export function savedRevisions(r: Revisions): Revisions | undefined {
  return r.show || r.rows.length > 0 || r.place || r.width || r.columns
    ? structuredClone(r)
    : undefined;
}

export function readLogo(raw: unknown): Logo {
  return typeof raw === 'string' && /^data:image\/(png|jpeg);base64,[\w+/=]+$/.test(raw)
    ? raw
    : undefined;
}

/** What the revision after `last` is called: A, B ... Z, AA - or 1, 2, 3 and 01, 02, 03. */
export function nextRevision(last: string | undefined): string {
  if (!last) return 'A';
  const number = /^(.*?)(\d+)$/.exec(last);
  if (number) {
    const next = String(Number(number[2]) + 1);
    return number[1]! + next.padStart(number[2]!.length, '0');
  }
  if (!/^[A-Z]+$/i.test(last)) return '';
  const letters = last.split('');
  for (let i = letters.length - 1; i >= 0; i--) {
    const c = letters[i]!;
    if (c !== 'Z' && c !== 'z') {
      letters[i] = String.fromCharCode(c.charCodeAt(0) + 1);
      return letters.join('');
    }
    letters[i] = c === 'Z' ? 'A' : 'a';
  }
  return letters[0]! + letters.join('');
}

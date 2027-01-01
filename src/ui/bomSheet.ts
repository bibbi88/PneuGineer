import { appState } from '../app/AppState';
import { buildBom, type BomRow } from '../bom/bom';
import type { BomPlace } from '../bom/partInfo';
import { createSvgEl } from '../components/shared/svgHelpers';

/**
 * The bill of materials on the page frame: a table standing on the title block, as on a drawing -
 * its heading at the bottom and the rows numbered upward from it, so it grows away from the
 * title block - or wherever the user has put it (ui/bomSheetDrag.ts).
 */

const ROW_H = 26;
const PAD = 10;
/** About the width of a character in the table's text, world px. */
const CHAR_W = 6.7;

interface Column {
  head: string;
  value(row: BomRow): string;
  min: number;
  max: number;
  /** Left out when no row has anything in it. */
  optional?: boolean;
}

const COLUMNS: Column[] = [
  { head: 'Pos', value: (r) => String(r.pos ?? ''), min: 44, max: 60 },
  { head: 'Qty', value: (r) => r.qty, min: 52, max: 90 },
  { head: 'Description', value: (r) => r.description, min: 160, max: 340 },
  { head: 'Manufacturer', value: (r) => r.manufacturer, min: 100, max: 180 },
  { head: 'Order code', value: (r) => r.orderCode, min: 100, max: 240 },
  { head: 'Note', value: (r) => r.note, min: 90, max: 220, optional: true },
];

function cut(text: string, width: number): string {
  const room = Math.floor((width - PAD * 2) / CHAR_W);
  return text.length <= room ? text : `${text.slice(0, Math.max(1, room - 1)).trimEnd()}…`;
}

/** The sheet, and the title block in its bottom right corner. */
export interface Sheet {
  x: number;
  y: number;
  w: number;
  h: number;
  titleW: number;
  titleH: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Kept free above the list where it would reach the sheet's own label. */
const LABEL_H = 44;
/** The least width of a column when the list has been made narrow. */
const NARROW = 60;

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

interface Layout extends Rect {
  columns: Array<Column & { w: number }>;
  shown: BomRow[];
  /** How many rows there is no room for. */
  left: number;
  /** The heading is at the top, and the rows go down from it. */
  top: boolean;
}

function layOut(sheet: Sheet): Layout | null {
  const rows = buildBom().filter((r) => r.shown);
  if (rows.length === 0) return null;
  const { place, width } = appState.bom;

  const used = COLUMNS.filter((c) => !c.optional || rows.some((r) => c.value(r)));
  const wanted = used.map(
    (c) => Math.max(c.head.length, ...rows.map((r) => c.value(r).length)) * CHAR_W + PAD * 2,
  );
  let widths = used.map((c, i) => clamp(wanted[i]!, c.min, c.max));
  const sum = (ws: number[]): number => ws.reduce((a, b) => a + b, 0);
  if (width === undefined) {
    // Never narrower than the title block it stands on.
    widths[2]! += Math.max(0, sheet.titleW - sum(widths));
  } else {
    // The numbers keep their columns; the texts share the rest by how long they are.
    const texts = widths.map((_, i) => i > 1);
    const fixed = sum(widths.filter((_, i) => !texts[i]));
    const total = clamp(width, fixed + NARROW * (widths.length - 2), sheet.w);
    const spare = total - fixed - NARROW * (widths.length - 2);
    const needs = wanted.map((w, i) => (texts[i] ? Math.max(1, w - NARROW) : 0));
    widths = widths.map((w, i) => (texts[i] ? NARROW + (spare * needs[i]!) / sum(needs) : w));
  }
  const w = sum(widths);

  const at = place ?? { top: false, left: false, dx: 0, dy: sheet.titleH };
  const dx = clamp(at.dx, 0, sheet.w - w);
  const x = at.left ? sheet.x + dx : sheet.x + sheet.w - dx - w;
  // At least the heading and a row, wherever it is.
  const dy = clamp(at.dy, 0, sheet.h - 3 * ROW_H);
  const overTitle = x + w > sheet.x + sheet.w - sheet.titleW + 1;
  const room = at.top ? sheet.h - dy - (overTitle ? sheet.titleH : 0) : sheet.h - dy - LABEL_H;
  const most = Math.max(1, Math.floor(room / ROW_H) - 1);
  const left = rows.length > most ? rows.length - (most - 1) : 0;
  const shown = rows.slice(0, rows.length - left);
  const h = (shown.length + 1 + (left > 0 ? 1 : 0)) * ROW_H;
  return {
    x,
    y: at.top ? sheet.y + dy : sheet.y + sheet.h - dy - h,
    w,
    h,
    columns: used.map((c, i) => ({ ...c, w: widths[i]! })),
    shown,
    left,
    top: at.top,
  };
}

/** How many rows of the list the sheet leaves out. */
export const rowsLeftOut = (sheet: Sheet): number => layOut(sheet)?.left ?? 0;

/** Where the list is drawn on the sheet. */
export const bomRect = (sheet: Sheet): Rect | null => layOut(sheet);

const SNAP = 14;

/** The place for a list moved to `r`: on the sheet, against its edges or the title block where it
 * is close to them, and not over the title block. Undefined for where it is by itself. */
export function placeAt(sheet: Sheet, r: Rect): BomPlace | undefined {
  const right = sheet.x + sheet.w;
  const bottom = sheet.y + sheet.h;
  const titleX = right - sheet.titleW;
  const titleY = bottom - sheet.titleH;
  const snap = (v: number, ...to: number[]): number => to.find((t) => Math.abs(t - v) <= SNAP) ?? v;
  let x = clamp(snap(r.x, sheet.x, right - r.w, titleX - r.w), sheet.x, right - r.w);
  let y = clamp(snap(r.y, sheet.y, bottom - r.h, titleY - r.h), sheet.y, bottom - r.h);
  const overX = x + r.w - titleX;
  const overY = y + r.h - titleY;
  if (overX > 0 && overY > 0) {
    // Out the shorter way, if there is room that way.
    if (overX < overY && x - overX >= sheet.x) x -= overX;
    else y = Math.max(sheet.y, y - overY);
  }
  const left = x + r.w / 2 < sheet.x + sheet.w / 2;
  const top = y + r.h / 2 < sheet.y + sheet.h / 2;
  const dx = Math.round(left ? x - sheet.x : right - x - r.w);
  const dy = Math.round(top ? y - sheet.y : bottom - y - r.h);
  if (!left && !top && dx === 0 && dy === sheet.titleH) return undefined;
  return { top, left, dx, dy };
}

/** Draws the list into `layer`, from its heading away from the nearer edge of the sheet. Rows
 * that don't fit are counted at its end rather than silently left out. */
export function drawBomTable(layer: SVGElement, sheet: Sheet): void {
  const table = layOut(sheet);
  if (!table) return;
  const { x, y, w, h, columns, shown, left, top } = table;
  const count = h / ROW_H;
  /** The top of the nth line, counted from the heading. */
  const rowTop = (n: number): number => (top ? y + n * ROW_H : y + h - (n + 1) * ROW_H);

  const group = createSvgEl('g', { class: 'pageFrameBom' });
  const line = (x1: number, y1: number, x2: number, y2: number): void => {
    group.append(createSvgEl('line', { x1, y1, x2, y2, class: 'pageFrameGridLine' }));
  };
  const write = (tx: number, n: number, value: string, cls: string): void => {
    if (!value) return;
    const t = createSvgEl('text', { x: tx, y: rowTop(n) + ROW_H / 2 + 4, class: cls });
    t.textContent = value;
    group.append(t);
  };

  group.append(createSvgEl('rect', { x, y, width: w, height: h, class: 'pageFrameTitleBlock' }));
  for (let i = 1; i < count; i++) line(x, y + i * ROW_H, x + w, y + i * ROW_H);
  if (left > 0) {
    const text = cut(`and ${left} more rows – see the separate list`, w);
    write(x + PAD, count - 1, text, 'pageFrameTitleLabel');
  }
  const gridTop = left > 0 && !top ? y + ROW_H : y;
  const gridBottom = left > 0 && top ? y + h - ROW_H : y + h;
  let cx = x;
  columns.forEach((c, i) => {
    if (i > 0) line(cx, gridTop, cx, gridBottom);
    write(cx + PAD, 0, cut(c.head, c.w), 'pageFrameTitleLabel');
    shown.forEach((row, n) => {
      write(cx + PAD, n + 1, cut(c.value(row), c.w), 'pageFrameTitleValue');
    });
    cx += c.w;
  });
  layer.append(group);
}

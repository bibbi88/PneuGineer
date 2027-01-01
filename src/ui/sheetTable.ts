import type { TablePlace, TableSettings } from '../app/drawingInfo';
import { createSvgEl } from '../components/shared/svgHelpers';

/** A table on the page frame, as the bill of materials and the revisions are: laid out from its
 * texts or to the width it has been given, and placed by a corner of the sheet. */

const ROW_H = 26;
const PAD = 10;
/** About the width of a character in the table's text, world px. */
const CHAR_W = 6.7;
/** Kept free above a table where it would reach the sheet's own label. */
const LABEL_H = 44;
/** The least width of a column of text when the table has been made narrow. */
const NARROW = 60;
const SNAP = 14;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The sheet, and the title block in its bottom right corner. */
export interface Sheet extends Rect {
  titleW: number;
  titleH: number;
}

export interface TableColumn<Row> {
  head: string;
  value(row: Row): string;
  min: number;
  max: number;
  /** Left out when no row has anything in it. */
  optional?: boolean;
  /** Keeps its width when the table is made wider or narrower. */
  fixed?: boolean;
  /** Takes what the table is wider than its texts need. */
  grows?: boolean;
}

export interface TableSpec<Row> {
  columns: TableColumn<Row>[];
  rows: Row[];
  settings: TableSettings;
  /** Where it is by itself. */
  home: TablePlace;
  /** Another table that it must stop short of. */
  clearOf?: Rect | null;
  /** Of too many rows, the last are kept rather than the first. */
  keepLast?: boolean;
  /** What is said of `n` rows left out. */
  more(n: number): string;
}

export interface TableLayout<Row> extends Rect {
  columns: Array<TableColumn<Row> & { w: number }>;
  shown: Row[];
  /** How many rows there is no room for. */
  left: number;
  /** The heading is at the top, and the rows go down from it. */
  top: boolean;
  more: string;
}

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
const sum = (ws: number[]): number => ws.reduce((a, b) => a + b, 0);

function cut(text: string, width: number): string {
  const room = Math.floor((width - PAD * 2) / CHAR_W);
  return text.length <= room ? text : `${text.slice(0, Math.max(1, room - 1)).trimEnd()}…`;
}

export function layOutTable<Row>(sheet: Sheet, spec: TableSpec<Row>): TableLayout<Row> {
  const { rows, settings, clearOf } = spec;
  const used = spec.columns.filter((c) => !c.optional || rows.some((r) => c.value(r)));
  const wanted = used.map(
    (c) => Math.max(c.head.length, ...rows.map((r) => c.value(r).length)) * CHAR_W + PAD * 2,
  );
  let widths = used.map((c, i) => clamp(wanted[i]!, c.min, c.max));
  if (settings.width === undefined) {
    // Never narrower than the title block.
    const grows = used.findIndex((c) => c.grows);
    widths[grows]! += Math.max(0, sheet.titleW - sum(widths));
  } else {
    // The texts share what the fixed columns leave, by how long they are.
    const least = sum(widths.map((w, i) => (used[i]!.fixed ? w : NARROW)));
    const spare = clamp(settings.width, least, sheet.w) - least;
    const needs = wanted.map((w, i) => (used[i]!.fixed ? 0 : Math.max(1, w - NARROW)));
    widths = widths.map((w, i) => (used[i]!.fixed ? w : NARROW + (spare * needs[i]!) / sum(needs)));
  }
  const w = sum(widths);

  const at = settings.place ?? spec.home;
  const dx = clamp(at.dx, 0, sheet.w - w);
  const x = at.left ? sheet.x + dx : sheet.x + sheet.w - dx - w;
  // At least the heading and a row, wherever it is.
  const dy = clamp(at.dy, 0, sheet.h - 3 * ROW_H);
  const bottom = sheet.y + sheet.h;
  // The side it is placed by, and how far it may grow from there.
  const edge = at.top ? sheet.y + dy : bottom - dy;
  const overTitle = x + w > sheet.x + sheet.w - sheet.titleW + 1;
  let end = at.top ? bottom - (overTitle ? sheet.titleH : 0) : sheet.y + LABEL_H;
  if (clearOf && x < clearOf.x + clearOf.w && x + w > clearOf.x) {
    if (at.top && clearOf.y > edge) end = Math.min(end, clearOf.y);
    if (!at.top && clearOf.y + clearOf.h < edge) end = Math.max(end, clearOf.y + clearOf.h);
  }
  const most = Math.max(1, Math.floor(Math.abs(end - edge) / ROW_H) - 1);
  const left = rows.length > most ? rows.length - Math.max(0, most - 1) : 0;
  const shown = spec.keepLast ? rows.slice(left) : rows.slice(0, rows.length - left);
  const h = (shown.length + 1 + (left > 0 ? 1 : 0)) * ROW_H;
  return {
    x,
    y: at.top ? edge : edge - h,
    w,
    h,
    columns: used.map((c, i) => ({ ...c, w: widths[i]! })),
    shown,
    left,
    top: at.top,
    more: left > 0 ? spec.more(left) : '',
  };
}

/** The place for a table moved to `r`: on the sheet, against its edges or the title block where it
 * is close to them, and not over the title block. Undefined for `home`, where it is by itself. */
export function placeTable(sheet: Sheet, r: Rect, home: TablePlace): TablePlace | undefined {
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
  if (left === home.left && top === home.top && dx === home.dx && dy === home.dy) return undefined;
  return { top, left, dx, dy };
}

/** Draws the table into `layer`, from its heading away from the nearer edge of the sheet. Rows
 * that don't fit are counted at its end rather than silently left out. */
export function drawTable<Row>(layer: SVGElement, table: TableLayout<Row>, cls: string): void {
  const { x, y, w, h, columns, shown, left, top } = table;
  const count = h / ROW_H;
  /** The top of the nth line, counted from the heading. */
  const rowTop = (n: number): number => (top ? y + n * ROW_H : y + h - (n + 1) * ROW_H);

  const group = createSvgEl('g', { class: cls });
  const line = (x1: number, y1: number, x2: number, y2: number): void => {
    group.append(createSvgEl('line', { x1, y1, x2, y2, class: 'pageFrameGridLine' }));
  };
  const write = (tx: number, n: number, value: string, textCls: string): void => {
    if (!value) return;
    const t = createSvgEl('text', { x: tx, y: rowTop(n) + ROW_H / 2 + 4, class: textCls });
    t.textContent = value;
    group.append(t);
  };

  group.append(createSvgEl('rect', { x, y, width: w, height: h, class: 'pageFrameTitleBlock' }));
  for (let i = 1; i < count; i++) line(x, y + i * ROW_H, x + w, y + i * ROW_H);
  if (left > 0) write(x + PAD, count - 1, cut(table.more, w), 'pageFrameTitleLabel');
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

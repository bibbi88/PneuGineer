import { buildBom, type BomRow } from '../bom/bom';
import { createSvgEl } from '../components/shared/svgHelpers';

/**
 * The bill of materials on the page frame: a table standing on the title block, as on a drawing -
 * its heading at the bottom and the rows numbered upward from it, so it grows away from the
 * title block.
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

/** How many rows of the list a sheet with `room` above its title block leaves out. */
export function rowsLeftOut(room: number): number {
  const rows = buildBom().filter((r) => r.shown).length;
  const most = rowsThatFit(room);
  return rows > most ? rows - (most - 1) : 0;
}

const rowsThatFit = (room: number): number => Math.max(1, Math.floor(room / ROW_H) - 1);

/** Draws the list into `layer` with its bottom right corner at (`right`, `bottom`), no higher
 * than `room`. Rows that don't fit are counted at the top rather than silently left out. */
export function drawBomTable(
  layer: SVGElement,
  right: number,
  bottom: number,
  room: number,
  minWidth: number,
): void {
  const rows = buildBom().filter((r) => r.shown);
  if (rows.length === 0) return;
  const left = rowsLeftOut(room);
  const shown = rows.slice(0, rows.length - left);

  const columns = COLUMNS.filter((c) => !c.optional || rows.some((r) => c.value(r))).map((c) => {
    const longest = Math.max(c.head.length, ...shown.map((r) => c.value(r).length));
    return { ...c, w: Math.min(c.max, Math.max(c.min, longest * CHAR_W + PAD * 2)) };
  });
  const natural = columns.reduce((sum, c) => sum + c.w, 0);
  // Never narrower than the title block it stands on.
  if (natural < minWidth) columns[2]!.w += minWidth - natural;
  const w = Math.max(natural, minWidth);

  const count = shown.length + 1 + (left > 0 ? 1 : 0);
  const h = count * ROW_H;
  const x = right - w;
  const y = bottom - h;
  const group = createSvgEl('g', { class: 'pageFrameBom' });
  const line = (x1: number, y1: number, x2: number, y2: number): void => {
    group.append(createSvgEl('line', { x1, y1, x2, y2, class: 'pageFrameGridLine' }));
  };
  const write = (tx: number, rowTop: number, value: string, cls: string): void => {
    if (!value) return;
    const t = createSvgEl('text', { x: tx, y: rowTop + ROW_H / 2 + 4, class: cls });
    t.textContent = value;
    group.append(t);
  };

  group.append(createSvgEl('rect', { x, y, width: w, height: h, class: 'pageFrameTitleBlock' }));
  for (let i = 1; i < count; i++) line(x, y + i * ROW_H, right, y + i * ROW_H);
  const tableTop = left > 0 ? y + ROW_H : y;
  if (left > 0)
    write(x + PAD, y, `and ${left} more rows – see the separate list`, 'pageFrameTitleLabel');
  let cx = x;
  columns.forEach((c, i) => {
    if (i > 0) line(cx, tableTop, cx, bottom);
    write(cx + PAD, bottom - ROW_H, c.head, 'pageFrameTitleLabel');
    shown.forEach((row, n) => {
      write(cx + PAD, bottom - (n + 2) * ROW_H, cut(c.value(row), c.w), 'pageFrameTitleValue');
    });
    cx += c.w;
  });
  layer.append(group);
}

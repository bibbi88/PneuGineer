import { appState } from '../app/AppState';
import { createSvgEl } from '../components/shared/svgHelpers';
import { buildBom, type BomRow } from './bom';

/**
 * The bill of materials as sheets of its own, A4 upright: the project's details, then the whole
 * list from the top down, on as many sheets as it takes. Nothing is shortened - a long text takes
 * more lines.
 */

/** The sheet inside a 10 mm margin, px (96 to the inch). */
export const PAGE_W = 718;
export const PAGE_H = 1047;
const FONT = 'Arial, Helvetica, sans-serif';
const SIZE = 11.5;
const LINE = 15;
const PAD = 6;
const FOOT = 24;

let pen: CanvasRenderingContext2D | null | undefined;
function widthOf(text: string): number {
  if (pen === undefined) pen = document.createElement('canvas').getContext('2d');
  if (!pen) return text.length * SIZE * 0.55;
  pen.font = `${SIZE}px ${FONT}`;
  return pen.measureText(text).width;
}

/** `text` in lines no wider than `width`; a word with no room on a line is broken. */
export function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(' ')) {
    if (line && widthOf(`${line} ${word}`) <= width) {
      line += ` ${word}`;
      continue;
    }
    if (line) lines.push(line);
    while (word.length > 1 && widthOf(word) > width) {
      let n = word.length - 1;
      while (n > 1 && widthOf(word.slice(0, n)) > width) n--;
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    line = word;
  }
  lines.push(line);
  return lines;
}

const COLUMNS: Array<{ head: string; w: number; value: (r: BomRow) => string }> = [
  { head: 'Pos', w: 38, value: (r) => String(r.pos ?? '') },
  { head: 'Qty', w: 58, value: (r) => r.qty },
  { head: 'Description', w: 222, value: (r) => r.description },
  { head: 'Manufacturer', w: 120, value: (r) => r.manufacturer },
  { head: 'Order code', w: 140, value: (r) => r.orderCode },
  { head: 'Note', w: 140, value: (r) => r.note },
];

export function bomPages(name: string, rows: BomRow[] = buildBom()): SVGSVGElement[] {
  const shown = rows.filter((r) => r.shown);
  const pages: SVGSVGElement[] = [];
  let page!: SVGSVGElement;
  let y = 0;

  const write = (
    x: number,
    base: number,
    text: string,
    more: Record<string, unknown> = {},
  ): void => {
    if (!text) return;
    const t = createSvgEl('text', {
      x,
      y: base,
      'font-family': FONT,
      'font-size': SIZE,
      fill: '#111',
      ...(more as Record<string, string | number>),
    });
    t.textContent = text;
    page.append(t);
  };
  const rule = (at: number, stroke: string): void => {
    page.append(
      createSvgEl('line', { x1: 0, x2: PAGE_W, y1: at, y2: at, stroke, 'stroke-width': 1 }),
    );
  };
  const newPage = (): void => {
    page = createSvgEl('svg', {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: `0 0 ${PAGE_W} ${PAGE_H}`,
      width: PAGE_W,
      height: PAGE_H,
    });
    page.append(createSvgEl('rect', { width: PAGE_W, height: PAGE_H, fill: '#fff' }));
    pages.push(page);
    y = 0;
  };
  const tableHead = (): void => {
    let x = 0;
    for (const c of COLUMNS) {
      write(x + PAD, y + LINE, c.head, { 'font-weight': 700, fill: '#444' });
      x += c.w;
    }
    y += LINE + 8;
    rule(y, '#111');
  };

  newPage();
  write(PAD, 24, 'Bill of materials', { 'font-size': 20, 'font-weight': 700 });
  y = 38;
  const info: Array<[string, string]> = [
    ['Project', name],
    ['Date', appState.projectDate],
    ['Company', appState.projectCompany],
    ['Author', appState.projectAuthor],
    ['Checked by', appState.projectCheckedBy],
  ];
  for (const [label, value] of info) {
    if (!value) continue;
    write(PAD, y + 11, `${label}:`, { fill: '#555' });
    for (const line of wrap(value, PAGE_W - 90)) {
      write(84, y + 11, line);
      y += LINE;
    }
  }
  y += 14;
  tableHead();

  for (const row of shown) {
    const cells = COLUMNS.map((c) => wrap(c.value(row), c.w - PAD * 2));
    const h = Math.max(...cells.map((c) => c.length)) * LINE + 7;
    if (y + h > PAGE_H - FOOT) {
      newPage();
      tableHead();
    }
    let x = 0;
    cells.forEach((lines, i) => {
      lines.forEach((line, n) => write(x + PAD, y + 14 + n * LINE, line));
      x += COLUMNS[i]!.w;
    });
    y += h;
    rule(y, '#ccc');
  }

  pages.forEach((p, i) => {
    page = p;
    const small = { 'font-size': 9.5, fill: '#666' };
    write(PAD, PAGE_H - 4, `${name} – bill of materials`, small);
    write(PAGE_W - PAD, PAGE_H - 4, `${i + 1} / ${pages.length}`, {
      ...small,
      'text-anchor': 'end',
    });
  });
  return pages;
}

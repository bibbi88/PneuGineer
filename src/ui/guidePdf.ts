import { downloadBlob, svgImage } from '../persistence/exportImage';
import { appCss } from '../persistence/recordVideo';
import { imageObject, MM, num, writePdf, type PdfImage } from '../persistence/pdfWriter';
import { FONT_OBJECTS, showText, textWidth, wrapText, type TextRun } from '../persistence/pdfText';

/**
 * A page of the component guide as a PDF: A4, with real text (to search, mark and copy) and the
 * pictures as they are shown. It is read off the page on screen, so it has the same depth and the
 * same valve set-up. The questions' answers, a click away on screen, come together at the end.
 */

const PAGE_W = 210 * MM;
const PAGE_H = 297 * MM;
const LEFT = 20 * MM;
const TOP = 18 * MM;
const WIDTH = PAGE_W - LEFT * 2;
const BOTTOM = PAGE_H - 20 * MM;
const BODY = 10;
const LEADING = 1.4;
const PICTURE_DPI = 300;

const INK = '0.07 g';
const GREY = '0.4 g';

export interface PdfPicture {
  image: PdfImage;
  /** Size to draw it at, pt, before it is fitted to its place. */
  w: number;
  h: number;
}

export type PdfBlock =
  | { kind: 'heading'; level: 1 | 2 | 3; text: string }
  | { kind: 'text'; runs: TextRun[]; bullet?: string; small?: boolean; shaded?: boolean }
  | { kind: 'table'; head: TextRun[][]; rows: TextRun[][][] }
  | { kind: 'cards'; cards: PdfCard[]; columns: number; framed: boolean };

export interface PdfCard {
  picture?: PdfPicture;
  title?: string;
  runs: TextRun[];
}

/** `blocks` laid out on as many pages as they take. */
export function layoutGuidePdf(blocks: PdfBlock[], title: string, footer: string): Uint8Array {
  const pages: string[][] = [];
  const pictures: PdfPicture[] = [];
  let ops: string[] = [];
  let y = BOTTOM + 1;

  const newPage = (): void => {
    ops = [];
    pages.push(ops);
    y = TOP;
  };
  /** Moves on to a new page unless there is room for `h` more. */
  const need = (h: number): void => {
    if (pages.length === 0 || (y + h > BOTTOM && y > TOP)) newPage();
  };
  const line = (runs: TextRun[], x: number, base: number, size: number, colour: string): void => {
    ops.push(`BT ${colour} 1 0 0 1 ${num(x)} ${num(PAGE_H - base)} Tm ${showText(runs, size)} ET`);
  };
  /** Lines from the top `at` on; returns where they end. */
  const lines = (all: TextRun[][], x: number, at: number, size: number, colour = INK): number => {
    all.forEach((runs, i) => line(runs, x, at + size * (i * LEADING + 1.05), size, colour));
    return at + all.length * size * LEADING;
  };
  const rule = (at: number, grey: number): void => {
    ops.push(
      `${grey} G 0.6 w ${num(LEFT)} ${num(PAGE_H - at)} m ${num(LEFT + WIDTH)} ${num(PAGE_H - at)} l S`,
    );
  };
  const picture = (p: PdfPicture, x: number, at: number, w: number, h: number): void => {
    let n = pictures.indexOf(p);
    if (n < 0) n = pictures.push(p) - 1;
    ops.push(`q ${num(w)} 0 0 ${num(h)} ${num(x)} ${num(PAGE_H - at - h)} cm /Im${n} Do Q`);
  };

  const heading = (level: 1 | 2 | 3, text: string, follows: number): void => {
    const size = level === 1 ? 20 : level === 2 ? 13 : 10.5;
    const wrapped = wrapText([{ text, bold: true }], size, WIDTH);
    const before = level === 1 ? 0 : level === 2 ? 14 : 9;
    const h = wrapped.length * size * LEADING;
    // Never left alone at the foot of a page.
    need(before + h + follows);
    if (y > TOP) y += before;
    y = lines(wrapped, LEFT, y, size) + (level === 1 ? 6 : 2);
  };

  const text = (b: Extract<PdfBlock, { kind: 'text' }>): void => {
    const size = b.small ? 8.5 : BODY;
    const indent = b.bullet ? 14 : b.shaded ? 8 : 0;
    const width = WIDTH - indent - (b.shaded ? 8 : 0);
    let rest = wrapText(b.runs, size, width);
    const step = size * LEADING;
    if (b.shaded) {
      const h = rest.length * step + 10;
      need(h + 4);
      ops.push(`1 0.965 0.9 rg ${num(LEFT)} ${num(PAGE_H - y - h)} ${num(WIDTH)} ${num(h)} re f`);
      lines(rest, LEFT + indent, y + 5, size);
      y += h + 5;
      return;
    }
    need(Math.min(rest.length, 2) * step);
    if (b.bullet) lines([[{ text: b.bullet }]], LEFT + (b.bullet === '•' ? 4 : 0), y, size);
    while (rest.length > 0) {
      let fit = Math.max(1, Math.floor((BOTTOM - y) / step + 1e-6));
      // No single line of it goes over to the next page.
      if (rest.length - fit === 1 && fit > 1) fit--;
      y = lines(rest.slice(0, fit), LEFT + indent, y, size, b.small ? GREY : INK);
      rest = rest.slice(fit);
      if (rest.length > 0) newPage();
    }
    y += b.bullet ? 2 : 5;
  };

  const table = (head: TextRun[][], rows: TextRun[][][]): void => {
    const size = 9;
    const gap = 12;
    const step = size * LEADING;
    // As they are written: the head and the first column bold.
    const all = [head, ...rows].map((r, i) =>
      r.map((cell, c) => (i === 0 || c === 0 ? cell.map((run) => ({ ...run, bold: true })) : cell)),
    );
    const columns = Math.max(...all.map((r) => r.length));
    const longest = (cell: TextRun[], split: RegExp | null): number =>
      Math.max(
        0,
        ...(split
          ? cell.flatMap((r) => r.text.split(split).map((w) => textWidth(w, size, r.bold)))
          : [cell.reduce((sum, r) => sum + textWidth(r.text, size, r.bold), 0)]),
      );
    const least: number[] = [];
    const wish: number[] = [];
    for (let c = 0; c < columns; c++) {
      least[c] = Math.max(...all.map((r) => longest(r[c] ?? [], / /))) + gap;
      wish[c] = Math.max(...all.map((r) => longest(r[c] ?? [], null))) + gap;
    }
    const sum = (a: number[]): number => a.reduce((s, w) => s + w, 0);
    // What is left after every column's longest word is shared by how much more each wants; the
    // square root keeps a short column from being squeezed by a long one.
    const extra = wish.map((w, c) => Math.sqrt(Math.max(0, w - (least[c] ?? 0))));
    const spare = WIDTH - sum(least);
    const widths =
      sum(wish) <= WIDTH || spare <= 0
        ? wish.map((w) => (w * WIDTH) / Math.max(WIDTH, sum(wish)))
        : least.map((w, c) => w + (spare * (extra[c] ?? 0)) / (sum(extra) || 1));

    const row = (cells: TextRun[][], bold: boolean, first: boolean): void => {
      const wrapped = cells.map((cell, c) =>
        wrapText(
          bold ? cell.map((r) => ({ ...r, bold: true })) : cell,
          size,
          (widths[c] ?? 0) - gap + 0.01,
        ),
      );
      const h = Math.max(...wrapped.map((w) => w.length)) * step + 6;
      if (!first && y + h > BOTTOM) {
        newPage();
        row(head, true, true);
      }
      let x = LEFT;
      wrapped.forEach((cell, c) => {
        lines(cell, x, y + 3, size, bold ? GREY : INK);
        x += widths[c] ?? 0;
      });
      y += h;
      rule(y, 0.85);
    };
    need(step * 4 + 12);
    row(head, true, true);
    for (const cells of rows) {
      row(
        cells.map((cell, c) => (c === 0 ? cell.map((r) => ({ ...r, bold: true })) : cell)),
        false,
        false,
      );
    }
    y += 8;
  };

  const cards = (b: Extract<PdfBlock, { kind: 'cards' }>): void => {
    const gap = 8;
    const pad = 8;
    const size = 8.5;
    const w = (WIDTH - gap * (b.columns - 1)) / b.columns;
    const inner = w - pad * 2;
    const maxPicture = b.framed ? 72 : 130;
    for (let i = 0; i < b.cards.length; i += b.columns) {
      const group = b.cards.slice(i, i + b.columns).map((card) => {
        const p = card.picture;
        const scale = p ? Math.min(1, inner / p.w, maxPicture / p.h) : 0;
        return {
          p,
          pw: (p?.w ?? 0) * scale,
          ph: (p?.h ?? 0) * scale,
          title: card.title ? wrapText([{ text: card.title, bold: true }], 9, inner) : [],
          text: card.runs.length > 0 ? wrapText(card.runs, size, inner) : [],
        };
      });
      const pictureH = Math.max(...group.map((g) => g.ph));
      const textH = Math.max(
        ...group.map((g) => (g.title.length * 9 + g.text.length * size) * LEADING),
      );
      const h = pad * 2 + pictureH + (pictureH > 0 ? 6 : 0) + textH;
      need(h);
      group.forEach((g, c) => {
        const x = LEFT + c * (w + gap);
        ops.push(`0.85 G 0.6 w ${num(x)} ${num(PAGE_H - y - h)} ${num(w)} ${num(h)} re S`);
        if (g.p) picture(g.p, x + (w - g.pw) / 2, y + pad + (pictureH - g.ph) / 2, g.pw, g.ph);
        const at = lines(g.title, x + pad, y + pad + pictureH + (pictureH > 0 ? 6 : 0), 9);
        lines(g.text, x + pad, at, size);
      });
      y += h + gap;
    }
    y += 2;
  };

  for (const [i, b] of blocks.entries()) {
    // Cards don't break, so they need more room to stay with their heading.
    const cardsNext = blocks.slice(i + 1, i + 3).some((next) => next.kind === 'cards');
    if (b.kind === 'heading') heading(b.level, b.text, cardsNext ? 190 : 46);
    else if (b.kind === 'text') text(b);
    else if (b.kind === 'table') table(b.head, b.rows);
    else cards(b);
  }
  if (pages.length === 0) newPage();
  pages.forEach((page, i) => {
    ops = page;
    line([{ text: footer }], LEFT, PAGE_H - 11 * MM, 8, GREY);
    const n = `${i + 1} / ${pages.length}`;
    line([{ text: n }], LEFT + WIDTH - textWidth(n, 8), PAGE_H - 11 * MM, 8, GREY);
  });

  // Objects from 4 on: the fonts, the pictures, then each page and its content.
  const fontAt = 4;
  const pictureAt = fontAt + FONT_OBJECTS.length;
  const pageAt = pictureAt + pictures.length;
  const resources =
    `<< /Font << ${FONT_OBJECTS.map((_, i) => `/F${i + 1} ${fontAt + i} 0 R`).join(' ')} >> ` +
    `/XObject << ${pictures.map((_, i) => `/Im${i} ${pictureAt + i} 0 R`).join(' ')} >> >>`;
  return writePdf(
    pages.map((_, i) => pageAt + i * 2),
    title,
    [
      ...FONT_OBJECTS.map((f) => [f]),
      ...pictures.map((p) => imageObject(p.image)),
      ...pages.flatMap((page, i) => {
        const content = page.join('\n');
        return [
          [
            `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(PAGE_W)} ${num(PAGE_H)}] ` +
              `/Resources ${resources} /Contents ${pageAt + i * 2 + 1} 0 R >>`,
          ],
          [`<< /Length ${content.length} >>\nstream\n${content}\nendstream`],
        ];
      }),
    ],
  );
}

/** The text of `node`, with its bold parts. */
function runsOf(node: Node, bold = false): TextRun[] {
  if (node.nodeType === Node.TEXT_NODE) return [{ text: node.textContent ?? '', bold }];
  const heavy = bold || (node as Element).tagName === 'B';
  return [...node.childNodes].flatMap((child) => runsOf(child, heavy));
}

/** The guide page `page` as blocks. `draw` turns a picture into an image. */
export async function guideBlocks(
  page: HTMLElement,
  credit: string,
  draw: (svg: SVGSVGElement) => Promise<PdfPicture | null>,
): Promise<PdfBlock[]> {
  const out: PdfBlock[] = [];
  const answers: PdfBlock[] = [];
  const pictureIn = async (el: Element): Promise<PdfPicture | undefined> => {
    const svg = el.querySelector<SVGSVGElement>('svg.guidePicture');
    return (svg && (await draw(svg))) ?? undefined;
  };

  async function walk(parent: Element): Promise<void> {
    for (const el of parent.children) {
      const is = (name: string): boolean => el.classList.contains(name);
      // Only for the screen: the contents list, the links to other pages, the set-up's buttons.
      if (
        is('guideContents') ||
        is('guideSetupBar') ||
        is('guideMore') ||
        el.querySelector(':scope > .guideRelated')
      ) {
        continue;
      }
      if (/^H[2-4]$/.test(el.tagName)) {
        const level = (Number(el.tagName[1]) - 1) as 1 | 2 | 3;
        out.push({ kind: 'heading', level, text: el.textContent ?? '' });
      } else if (el.tagName === 'P') out.push({ kind: 'text', runs: runsOf(el) });
      else if (el.tagName === 'UL') {
        for (const li of el.children) out.push({ kind: 'text', runs: runsOf(li), bullet: '•' });
      } else if (el.tagName === 'TABLE') {
        const rows = [...el.querySelectorAll('tr')].map((tr) =>
          [...tr.children].map((cell) => runsOf(cell)),
        );
        out.push({ kind: 'table', head: rows[0] ?? [], rows: rows.slice(1) });
      } else if (is('guideFields')) {
        const runs = [...el.querySelectorAll('label')].flatMap((label, i): TextRun[] => [
          { text: `${i > 0 ? '  ·  ' : ''}${label.querySelector('span')?.textContent}: ` },
          { text: label.querySelector('select')?.selectedOptions[0]?.text ?? '', bold: true },
        ]);
        out.push({ kind: 'text', runs });
      } else if (is('guideFigures') || is('guideCards')) {
        const framed = is('guideCards');
        const cards: PdfCard[] = [];
        for (const card of el.children) {
          const picture = await pictureIn(card);
          const body = card.querySelector(framed ? 'p' : 'figcaption');
          cards.push({
            ...(picture ? { picture } : {}),
            title: card.querySelector('.guideCardTitle')?.textContent ?? '',
            runs: body ? runsOf(body) : [],
          });
        }
        out.push({ kind: 'cards', cards, framed, columns: framed ? 3 : 2 });
      } else if (is('guideMistake')) {
        const [title, text] = [el.querySelector('b'), el.querySelector('p')];
        out.push({
          kind: 'text',
          shaded: true,
          runs: [
            { text: `${title?.textContent ?? ''}. `, bold: true },
            ...(text ? runsOf(text) : []),
          ],
        });
      } else if (is('guideQuestion')) {
        const bullet = `${answers.length + 1}.`;
        const [question, answer] = [el.querySelector('summary'), el.querySelector('p')];
        if (question) out.push({ kind: 'text', runs: runsOf(question), bullet });
        if (answer) answers.push({ kind: 'text', runs: runsOf(answer), bullet });
      } else await walk(el);
    }
  }
  await walk(page);
  if (answers.length > 0) out.push({ kind: 'heading', level: 2, text: 'Answers' }, ...answers);
  out.push(
    { kind: 'text', runs: [{ text: '' }] },
    { kind: 'text', runs: [{ text: credit }], small: true },
  );
  return out;
}

/** One of the page's pictures, drawn sharply enough to print. */
async function drawPicture(shown: SVGSVGElement, css: string): Promise<PdfPicture | null> {
  const [, , w = 1, h = 1] = (shown.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
  const svg = shown.cloneNode(true) as SVGSVGElement;
  svg.removeAttribute('class');
  svg.removeAttribute('style');
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  svg.style.fontFamily = getComputedStyle(document.body).fontFamily;
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = css;
  svg.prepend(style);
  // As on screen, at most 1.3 times the canvas's size (at 96 px to the inch).
  const size = 1.3 * 0.75;
  const image = await svgImage(svg, (size / 72) * PICTURE_DPI);
  return image && { image, w: w * size, h: h * size };
}

/** Saves the guide page shown in `page` as a PDF. */
export async function saveGuidePdf(
  page: HTMLElement,
  title: string,
  depth: string,
  credit: string,
): Promise<void> {
  const css = appCss();
  const blocks = await guideBlocks(page, credit, (svg) => drawPicture(svg, css));
  const pdf = layoutGuidePdf(blocks, title, `PneuGineer component guide – ${title} – ${depth}`);
  const name = `${title} - ${depth}`.replace(/[\\/:*?"<>|]/g, '-');
  downloadBlob(new Blob([pdf as BlobPart], { type: 'application/pdf' }), `${name}.pdf`);
}

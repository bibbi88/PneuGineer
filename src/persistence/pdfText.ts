/**
 * Text for a PDF in the standard fonts every reader has (Helvetica, its bold, and Symbol for the
 * Greek letters and arrows Helvetica lacks), so nothing has to be embedded: which bytes a string
 * becomes, how wide it is, and where its lines break.
 */

export type PdfFont = 'regular' | 'bold';

/** Text in one weight. */
export interface TextRun {
  text: string;
  bold?: boolean;
}

/** Advance widths, 1/1000 em, of the WinAnsi characters 32 to 255. */
const WIDTHS: Record<PdfFont, number[]> = {
  regular: widths(`
278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556
556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833
722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556
556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334
260 334 584 350 556 350 222 556 333 1000 556 556 333 1000 667 333 1000 350 611 350 350 222
222 333 333 350 556 1000 333 1000 500 333 944 350 500 667 278 333 556 556 556 556 260 556
333 737 370 556 584 333 737 333 400 584 333 333 333 556 537 278 333 333 365 556 834 834 834
611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778
778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278
278 278 278 556 556 556 556 556 556 556 584 611 556 556 556 556 500 556 500
`),
  bold: widths(`
278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556
556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833
722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611
556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389
280 389 584 350 556 350 278 556 500 1000 556 556 333 1000 667 333 1000 350 611 350 350 278
278 500 500 350 556 1000 333 1000 556 333 944 350 500 667 278 333 556 556 556 556 280 556
333 737 370 556 584 333 737 333 400 584 333 333 333 611 556 278 333 333 365 556 834 834 834
611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778
778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278
278 278 278 611 611 611 611 611 611 611 584 611 611 611 611 611 556 611 556
`),
};

function widths(list: string): number[] {
  return list.trim().split(/\s+/).map(Number);
}

/** Characters taken from the Symbol font: [its code, its width]. */
const SYMBOL: Record<string, [number, number]> = {
  '→': [0xae, 987],
  '←': [0xac, 987],
  '↑': [0xad, 603],
  '↓': [0xaf, 603],
  '↔': [0xab, 1042],
  '−': [0x2d, 549],
  '≤': [0xa3, 549],
  '≥': [0xb3, 549],
  '≈': [0xbb, 549],
  Δ: [0x44, 612],
  Ω: [0x57, 768],
  η: [0x68, 603],
  π: [0x70, 549],
};

/** WinAnsi's characters outside Latin-1. */
const WIN_ANSI: Record<string, number> = {
  '€': 0x80,
  '…': 0x85,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
};

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉';
/** A subscript's size and drop, as parts of the text's own size. */
const SUB_SIZE = 0.65;
const SUB_DROP = 0.15;

interface Glyph {
  font: PdfFont | 'symbol';
  code: number;
  /** 1/1000 em at the text's own size. */
  width: number;
  sub: boolean;
}

function glyph(ch: string, font: PdfFont): Glyph {
  const sub = SUBSCRIPTS.indexOf(ch);
  if (sub >= 0) {
    const code = 48 + sub;
    return { font, code, width: (WIDTHS[font][code - 32] ?? 0) * SUB_SIZE, sub: true };
  }
  const symbol = SYMBOL[ch];
  if (symbol) return { font: 'symbol', code: symbol[0], width: symbol[1], sub: false };
  const point = ch.codePointAt(0) ?? 63;
  const plain = (point >= 32 && point < 127) || (point >= 160 && point < 256);
  // A character neither font has shows as "?": the tests keep the guide free of them.
  const code = WIN_ANSI[ch] ?? (plain ? point : 63);
  return { font, code, width: WIDTHS[font][code - 32] ?? 0, sub: false };
}

/** Whether `ch` can be written as itself. */
export function hasPdfGlyph(ch: string): boolean {
  return ch === '?' || glyph(ch, 'regular').code !== 63;
}

/** The width of `text`, pt. */
export function textWidth(text: string, size: number, bold = false): number {
  let sum = 0;
  for (const ch of text) sum += glyph(ch, bold ? 'bold' : 'regular').width;
  return (sum * size) / 1000;
}

const FONT_NAMES = { regular: 'F1', bold: 'F2', symbol: 'F3' };

/** The objects behind FONT_NAMES, in order. */
export const FONT_OBJECTS = [
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Symbol >>',
];

/** The operators that show `runs` from the current text position on. */
export function showText(runs: TextRun[], size: number): string {
  const out: string[] = [];
  let style = '';
  let hex = '';
  const flush = (): void => {
    if (hex) out.push(`<${hex}> Tj`);
    hex = '';
  };
  for (const run of runs) {
    for (const ch of run.text) {
      const g = glyph(ch, run.bold ? 'bold' : 'regular');
      const next = `/${FONT_NAMES[g.font]} ${g.sub ? size * SUB_SIZE : size} Tf ${g.sub ? -size * SUB_DROP : 0} Ts`;
      if (next !== style) {
        flush();
        out.push(next);
        style = next;
      }
      hex += g.code.toString(16).padStart(2, '0');
    }
  }
  flush();
  return out.join(' ');
}

/** `runs` broken into lines no wider than `width`, pt. Breaks at ordinary spaces only: a
 * no-break space holds. A word wider than the line is broken inside. */
export function wrapText(runs: TextRun[], size: number, width: number): TextRun[][] {
  const lines: TextRun[][] = [];
  let line: TextRun[] = [];
  let used = 0;
  // A word may change weight inside ("**1**-port"), so it is a list of runs too.
  let word: TextRun[] = [];
  let space: TextRun | null = null;

  const widthOf = (r: TextRun): number => textWidth(r.text, size, r.bold);
  const add = (r: TextRun): void => {
    const last = line.at(-1);
    if (last && Boolean(last.bold) === Boolean(r.bold)) last.text += r.text;
    else line.push({ ...r });
    used += widthOf(r);
  };
  const newLine = (): void => {
    lines.push(line);
    line = [];
    used = 0;
  };
  const endWord = (): void => {
    if (word.length === 0) return;
    const w = word.reduce((sum, r) => sum + widthOf(r), 0);
    const gap = space && line.length > 0 ? widthOf(space) : 0;
    if (line.length > 0 && used + gap + w > width) newLine();
    else if (space && line.length > 0) add(space);
    for (const r of word) {
      if (used + widthOf(r) <= width) add(r);
      else {
        for (const ch of r.text) {
          const c = { ...r, text: ch };
          if (line.length > 0 && used + widthOf(c) > width) newLine();
          add(c);
        }
      }
    }
    word = [];
    space = null;
  };

  for (const run of runs) {
    for (const part of run.text.split(/([ \n\t]+)/)) {
      if (!part) continue;
      if (/^[ \n\t]+$/.test(part)) {
        endWord();
        space ??= { text: ' ', bold: run.bold };
      } else word.push({ text: part, bold: run.bold });
    }
  }
  endWord();
  if (line.length > 0 || lines.length === 0) newLine();
  return lines;
}

import { describe, expect, it } from 'vitest';
import { showText, textWidth, wrapText } from '../persistence/pdfText';
import { guideBlocks, layoutGuidePdf, type PdfBlock } from './guidePdf';

const latin1 = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => String.fromCharCode(b)).join('');
const plain = (lines: Array<Array<{ text: string }>>): string[] =>
  lines.map((l) => l.map((r) => r.text).join(''));

describe('text in a PDF', () => {
  it('is as wide as Helvetica makes it', () => {
    expect(textWidth('Port 1', 10)).toBeCloseTo(6.67 + 5.56 + 3.33 + 2.78 + 2.78 + 5.56);
    expect(textWidth('→', 10)).toBeCloseTo(9.87);
  });

  it('wraps at spaces, keeps no-break spaces, and never exceeds the width', () => {
    const lines = wrapText(
      [{ text: 'at least 1.5\u00a0bar on ' }, { text: 'X', bold: true }],
      10,
      55,
    );
    expect(plain(lines)).toEqual(['at least', '1.5\u00a0bar on X']);
    expect(plain(wrapText([{ text: 'abcdefghij' }], 10, 20)).join('')).toBe('abcdefghij');
    for (const l of wrapText([{ text: 'some words to be broken into lines' }], 10, 60)) {
      expect(l.reduce((w, r) => w + textWidth(r.text, 10, r.bold), 0)).toBeLessThanOrEqual(60);
    }
  });

  it('takes arrows and Greek letters from the Symbol font', () => {
    expect(showText([{ text: '1→4' }], 10)).toBe(
      '/F1 10 Tf 0 Ts <31> Tj /F3 10 Tf 0 Ts <ae> Tj /F1 10 Tf 0 Ts <34> Tj',
    );
  });
});

describe('the guide as a PDF', () => {
  it('takes as many pages as the text needs, each numbered, with every object in the table', () => {
    const blocks: PdfBlock[] = Array.from({ length: 90 }, (_, i) => ({
      kind: 'text',
      runs: [{ text: `Paragraph ${i}. ${'Air goes out through the exhaust. '.repeat(6)}` }],
    }));
    const text = latin1(layoutGuidePdf(blocks, 'Test', 'Footer'));
    const count = Number(/\/Count (\d+)/.exec(text)?.[1]);
    expect(count).toBeGreaterThan(2);
    expect(text.match(/\/Type \/Page /g)).toHaveLength(count);
    const xref = Number(/startxref\n(\d+)/.exec(text)?.[1]);
    const offsets = [...text.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) =>
      Number(m[1]),
    );
    offsets.forEach((at, i) => {
      expect(text.slice(at, at + 12).startsWith(`${i + 1} 0 obj\n`)).toBe(true);
    });
    // Nothing below the footer or above the page.
    for (const m of text.matchAll(/1 0 0 1 [\d.]+ (-?[\d.]+) Tm/g)) {
      expect(Number(m[1])).toBeGreaterThan(25);
      expect(Number(m[1])).toBeLessThan(842);
    }
  });

  it('gathers the answers at the end and leaves out what is only for the screen', async () => {
    const page = document.createElement('div');
    page.innerHTML =
      '<h2>T</h2><nav class="guideContents"><b>On this page</b></nav>' +
      '<section><h3>Check yourself</h3><details class="guideQuestion"><summary>Why?</summary>' +
      '<p>Because <b>so</b>.</p></details></section>' +
      '<section><h3>Read next</h3><div class="guideRelated"></div></section>';
    const blocks = await guideBlocks(page, 'Credit', () => Promise.resolve(null));
    const texts = blocks.map((b) =>
      b.kind === 'heading' ? b.text : b.kind === 'text' ? b.runs.map((r) => r.text).join('') : '',
    );
    expect(texts).toEqual(['T', 'Check yourself', 'Why?', 'Answers', 'Because so.', '', 'Credit']);
  });
});

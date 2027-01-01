import { describe, expect, it } from 'vitest';
import { decodeText, guessSeparator, parseSeparated, readTable } from './csv';
import {
  articleAsPart,
  findArticles,
  guessColumns,
  keepList,
  partLists,
  readArticles,
  rememberedColumns,
  removeList,
} from './partLists';

const bytes = (...b: number[]): Uint8Array => new Uint8Array(b);

describe('reading a CSV file', () => {
  it('reads quotes, line breaks in a field, and inch marks', () => {
    expect(parseSeparated('a;"b;c";"say ""hi"""\r\n"two\nlines";1/2";"1/4" pipe"\n', ';')).toEqual([
      ['a', 'b;c', 'say "hi"'],
      ['two\nlines', '1/2"', '1/4" pipe'],
    ]);
  });
  it('keeps empty fields, skips empty rows, and survives a quote that never ends', () => {
    expect(parseSeparated('a;;\n\n;;\n"b;c\nd;e', ';')).toEqual([
      ['a', '', ''],
      ['"b', 'c'],
      ['d', 'e'],
    ]);
  });
  it('finds the separator', () => {
    expect(guessSeparator('Code;Text\nA;1,5 mm\nB;2,5 mm')).toBe(';');
    expect(guessSeparator('Code,Text\nA,x\nB,y')).toBe(',');
    expect(guessSeparator('Code\tText\nA\tx, y')).toBe('\t');
    expect(readTable('sep=|\r\na|b;c')).toEqual([['a', 'b;c']]);
  });
  it('reads the character sets spreadsheets write', () => {
    expect(decodeText(bytes(0xef, 0xbb, 0xbf, 0x61))).toBe('a');
    expect(decodeText(bytes(0xff, 0xfe, 0xe4, 0))).toBe('ä');
    expect(decodeText(bytes(0x62, 0xe4))).toBe('bä');
    expect(decodeText(new TextEncoder().encode('bä'))).toBe('bä');
  });
  it('says what to do with an Excel file', () => {
    expect(() => decodeText(bytes(0x50, 0x4b, 3, 4))).toThrow(/Excel/);
    expect(() => decodeText(bytes(0x61, 0, 0, 0))).toThrow(/text file/);
  });
});

describe('finding the columns', () => {
  it.each([
    ['Artikelnummer;Benämning;Tillverkare', { orderCode: 0, description: 1, manufacturer: 2 }],
    ['Qty;Type code;Part number;Description', { orderCode: 1, description: 3 }],
    ['Tuotenumero;Nimitys;Valmistaja', { orderCode: 0, description: 1, manufacturer: 2 }],
    ['Bezeichnung;Teilenummer;Bemerkung', { orderCode: 1, description: 0, note: 2 }],
  ])('%s', (heading, columns) => {
    expect(guessColumns(readTable(`${heading}\na;b;c;d`))).toMatchObject({ headings: 0, columns });
  });
  it('finds headings below other lines, and manages without any', () => {
    const rows = readTable('My cart\nDate;2026-01-01\nOrder code;Description\nX1;Valve');
    expect(guessColumns(rows).headings).toBe(2);
    expect(guessColumns([['X1', 'Valve']])).toMatchObject({
      headings: -1,
      columns: { orderCode: 0, description: 1 },
    });
  });
});

describe('the articles', () => {
  const rows = readTable(
    'Code;Description;Brand\nAB-10;Valve 5/2;\nAB-10;Valve 5/2;\n;;Acme\nCD 20;Cylinder;Other',
  );
  const articles = readArticles(rows, { ...guessColumns(rows), manufacturer: 'Acme' });

  it('are each read once, with the manufacturer for those that name none', () => {
    expect(articles).toEqual([
      { orderCode: 'AB-10', description: 'Valve 5/2', manufacturer: 'Acme' },
      { orderCode: 'CD 20', description: 'Cylinder', manufacturer: 'Other' },
    ]);
  });
  it('are found by words, and by code without its dashes', () => {
    const list = [{ name: 'L', at: 0, articles }];
    const codes = (q: string): unknown[] =>
      findArticles(list, q, 10).articles.map((a) => a.orderCode);
    expect(codes('valve acme')).toEqual(['AB-10']);
    expect(codes('cd20')).toEqual(['CD 20']);
    expect(codes('5/2')).toEqual(['AB-10']);
    expect(codes('nothing')).toEqual([]);
    expect(findArticles(list, '', 1)).toMatchObject({ total: 2, articles: [articles[0]] });
  });
  it('replace the whole earlier article, but not a note they have nothing for', () => {
    expect(articleAsPart({ orderCode: 'X' })).toEqual({
      orderCode: 'X',
      description: '',
      manufacturer: '',
    });
  });
  it('are kept by name, with how the columns were read', async () => {
    const map = { headings: 0, columns: { orderCode: 1 }, manufacturer: 'Acme' };
    await keepList({ name: 'L', at: 1, articles }, rows, map);
    await keepList({ name: 'L', at: 2, articles: [] }, rows, map);
    expect((await partLists()).map((l) => l.at)).toEqual([2]);
    expect(await rememberedColumns([['Export'], ...rows])).toEqual({ ...map, headings: 1 });
    expect(await rememberedColumns([['Else']])).toBeNull();
    await removeList('L');
    expect(await partLists()).toEqual([]);
  });
});

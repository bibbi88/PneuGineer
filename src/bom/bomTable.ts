import { buildBom, rowPlaces, type BomRow } from './bom';

/** The list as a table for a spreadsheet: as a file of separated values, or to paste. */

export interface TableFormat {
  separator: ';' | ',' | '\t';
  decimal: ',' | '.';
}

const HEAD = [
  'Pos',
  'Qty',
  'Unit',
  'Description',
  'Manufacturer',
  'Order code',
  'Note',
  'In the diagram',
];

/** Whether numbers are written with a decimal comma where the user is - and so lists separated
 * by semicolons, which is what a spreadsheet there opens into columns. */
export function usesDecimalComma(locale?: string): boolean {
  return new Intl.NumberFormat(locale).format(1.5).includes(',');
}

/** One field. Text a spreadsheet would run as a formula is marked as text. */
function field(value: string, separator: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) && !/^[+-]?[\d.,\s]+$/.test(value) ? `'${value}` : value;
  const quote = safe.includes(separator) || /["\r\n]/.test(safe);
  return quote ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** What is shown of the list, one line a row under a line of headings. */
export function bomAsTable(format: TableFormat, rows: BomRow[] = buildBom()): string {
  const lines = rows
    .filter((r) => r.shown)
    .map((r) => [
      String(r.pos),
      String(r.amount).replace('.', format.decimal),
      r.unit,
      r.description,
      r.manufacturer,
      r.orderCode,
      r.note,
      // One hose reads as from where to where; many together would only be a long list.
      (r.source.kind === 'hoses' && r.source.items.length > 1 ? [] : rowPlaces(r))
        .map((p) => p.name)
        .filter(Boolean)
        .join(', '),
    ]);
  return [HEAD, ...lines]
    .map((cells) => cells.map((c) => field(c, format.separator)).join(format.separator))
    .join('\r\n');
}

/** As a CSV file, marked as UTF-8 so that a spreadsheet reads å, ä, ö and × right. */
export function bomAsCsv(format: TableFormat): string {
  return `\uFEFF${bomAsTable(format)}\r\n`;
}

import { appState } from '../app/AppState';
import type { TablePlace } from '../app/drawingInfo';
import { buildBom, type BomRow } from '../bom/bom';
import { revisionRect } from './revisionSheet';
import {
  drawTable,
  layOutTable,
  placeTable,
  type Rect,
  type Sheet,
  type TableBox,
  type TableColumn,
  type TableLayout,
} from './sheetTable';

/**
 * The bill of materials on the page frame: a table standing on the title block, as on a drawing -
 * its heading at the bottom and the rows numbered upward from it, so it grows away from the
 * title block - or wherever the user has put it (ui/sheetTableDrag.ts).
 */

const COLUMNS: TableColumn<BomRow>[] = [
  { head: 'Pos', value: (r) => String(r.pos ?? ''), min: 44, max: 60, fixed: true },
  { head: 'Qty', value: (r) => r.qty, min: 52, max: 90, fixed: true },
  { head: 'Description', value: (r) => r.description, min: 160, max: 340, grows: true },
  { head: 'Manufacturer', value: (r) => r.manufacturer, min: 100, max: 180 },
  { head: 'Order code', value: (r) => r.orderCode, min: 100, max: 240 },
  { head: 'Note', value: (r) => r.note, min: 90, max: 220, optional: true },
];

/** On the title block. */
export const bomHome = (sheet: Sheet): TablePlace => ({
  top: false,
  left: false,
  dx: 0,
  dy: sheet.titleH,
});

function layOut(sheet: Sheet): TableLayout<BomRow> | null {
  const rows = buildBom().filter((r) => r.shown);
  if (rows.length === 0) return null;
  return layOutTable(sheet, {
    columns: COLUMNS,
    rows,
    settings: appState.bom,
    home: bomHome(sheet),
    clearOf: revisionRect(sheet),
    more: (n) => `and ${n} more rows – see the separate list`,
  });
}

/** How many rows of the list the sheet leaves out. */
export const rowsLeftOut = (sheet: Sheet): number => layOut(sheet)?.left ?? 0;

/** Where the list is on the sheet, if there is anything in it. */
export const bomRect = (sheet: Sheet): TableBox | null => layOut(sheet);

export const placeAt = (sheet: Sheet, r: Rect): TablePlace | undefined =>
  placeTable(sheet, r, bomHome(sheet));

export function drawBomTable(layer: SVGElement, sheet: Sheet): void {
  const table = layOut(sheet);
  if (table) drawTable(layer, table, 'pageFrameBom');
}

import { appState } from '../app/AppState';
import { cleanRevision, type Revision, type TablePlace } from '../app/drawingInfo';
import { drawTable, layOutTable, type Sheet, type TableBox, type TableColumn } from './sheetTable';

/** The revision table on the page frame: in its top right corner, the newest at the end - or
 * wherever the user has put it. */

const COLUMNS: TableColumn<Revision>[] = [
  { head: 'Rev', value: (r) => r.rev, min: 44, max: 80, fixed: true },
  { head: 'Date', value: (r) => r.date, min: 88, max: 110, fixed: true },
  { head: 'Description', value: (r) => r.description, min: 160, max: 340, grows: true },
  { head: 'By', value: (r) => r.by, min: 70, max: 150 },
  { head: 'Approved', value: (r) => r.approved, min: 80, max: 150, optional: true },
];

export const REVISIONS_HOME: TablePlace = { top: true, left: false, dx: 0, dy: 0 };

const layOut = (sheet: Sheet) =>
  layOutTable(sheet, {
    columns: COLUMNS,
    // An empty line to begin with.
    rows: appState.revisions.rows.length > 0 ? appState.revisions.rows : [cleanRevision({})],
    settings: appState.revisions,
    home: REVISIONS_HOME,
    keepLast: true,
    more: (n) => `and ${n} earlier`,
  });

/** Where it is drawn on the sheet, if it is. */
export const revisionRect = (sheet: Sheet): TableBox | null =>
  appState.revisions.show ? layOut(sheet) : null;

export function drawRevisions(layer: SVGElement, sheet: Sheet): void {
  if (appState.revisions.show) drawTable(layer, layOut(sheet), 'pageFrameRevisions');
}

import { appState } from '../app/AppState';
import type { TablePlace, TableSettings } from '../app/drawingInfo';
import { ownLogo } from '../app/ownLogo';
import { canEdit } from '../app/modes';
import { showContextMenu } from '../interaction/contextMenu';
import { bomHome, bomRect } from './bomSheet';
import { openBomWindow } from './bomWindow';
import { logoRect, renderPageFrame, sheetNow } from './pageFrame';
import { REVISIONS_HOME, revisionRect } from './revisionSheet';
import { openRevisionsWindow } from './revisionsWindow';
import {
  fitColumn,
  moveColumnSide,
  placeTable,
  stretchColumns,
  type Rect,
  type Sheet,
  type TableBox,
} from './sheetTable';
import { chooseLogo, setLogo, setLogoShown } from './titleLogo';
import type { ViewportAdapter } from './viewport';

/** Moving the tables on the page frame, and changing their width by their sides and that of
 * their columns by the lines between them; and the menus of the tables and the logo. */

/** How near a side takes hold of it, px on the screen. */
const SIDE = 7;
/** Of that, how near the line between two columns. */
const COLUMN_SHARE = 0.7;

interface SheetTable {
  settings(): TableSettings;
  rect(sheet: Sheet): TableBox | null;
  home(sheet: Sheet): TablePlace;
  homeLabel: string;
  editLabel: string;
  edit(): void;
}

/** The one drawn last, on top, first. */
const TABLES: SheetTable[] = [
  {
    settings: () => appState.bom,
    rect: bomRect,
    home: bomHome,
    homeLabel: 'Back to the title block',
    editLabel: 'Bill of materials…',
    edit: openBomWindow,
  },
  {
    settings: () => appState.revisions,
    rect: revisionRect,
    home: () => REVISIONS_HOME,
    homeLabel: 'Back to the corner',
    editLabel: 'Revisions…',
    edit: openRevisionsWindow,
  },
];

interface Hold {
  table: SheetTable;
  /** What is taken hold of: the whole, a side, or the right side of the nth column. */
  grip: 'move' | 'left' | 'right' | number;
  sheet: Sheet;
  rect: TableBox;
}

/** The tables lie under the layers of the diagram, so the presses on the empty canvas that fall
 * within them are taken here, ahead of the marquee's: a part lying over a table keeps its own. */
export function initSheetTableDrag(
  workspaceEl: HTMLElement,
  connLayer: SVGSVGElement,
  viewport: ViewportAdapter,
): void {
  /** The sheet and the point on it, for a mouse on the empty canvas that can be edited. */
  function onSheet(e: MouseEvent): { sheet: Sheet; p: { x: number; y: number } } | null {
    if (e.target !== connLayer && e.target !== workspaceEl) return null;
    const sheet = canEdit(appState.mode) ? sheetNow() : null;
    return sheet && { sheet, p: viewport.clientToWorld(e.clientX, e.clientY) };
  }

  function holdAt(e: MouseEvent): Hold | null {
    const at = onSheet(e);
    if (!at) return null;
    const { sheet, p } = at;
    const side = SIDE / viewport.getTransform().scale;
    for (const table of TABLES) {
      const r = table.settings().show ? table.rect(sheet) : null;
      if (!r || p.y < r.y || p.y > r.y + r.h || p.x < r.x - side || p.x > r.x + r.w + side) {
        continue;
      }
      let grip: Hold['grip'] =
        p.x <= r.x + side ? 'left' : p.x >= r.x + r.w - side ? 'right' : 'move';
      if (grip === 'move') {
        let x = r.x;
        r.columns.slice(0, -1).forEach((c, n) => {
          x += c.w;
          if (Math.abs(p.x - x) <= side * COLUMN_SHARE) grip = n;
        });
      }
      return { table, grip, sheet, rect: r };
    }
    return null;
  }

  function onLogo(e: MouseEvent): boolean {
    const at = onSheet(e);
    const r = at && logoRect(at.sheet);
    if (!r) return false;
    const { p } = at;
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  let dragging = false;
  workspaceEl.addEventListener('mousemove', (e) => {
    if (dragging) return;
    const grip = e.buttons === 0 ? holdAt(e)?.grip : undefined;
    workspaceEl.classList.toggle('overSheetTable', grip === 'move');
    workspaceEl.classList.toggle('overSheetTableSide', grip !== undefined && grip !== 'move');
  });

  const onPress = (e: MouseEvent): void => {
    // Alt + left moves the view (ui/viewport.ts).
    if (e.button !== 0 || e.altKey) return;
    const hold = holdAt(e);
    if (!hold) return;
    const { table, grip, sheet, rect: from } = hold;
    e.preventDefault();
    e.stopPropagation();
    // A field being typed in is done with.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const ownColumns = table.settings().columns !== undefined;
    const start = viewport.clientToWorld(e.clientX, e.clientY);

    const onMove = (ev: MouseEvent): void => {
      if (!dragging && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;
      dragging = true;
      const settings = table.settings();
      const p = viewport.clientToWorld(ev.clientX, ev.clientY);
      const dx = p.x - start.x;
      const to: Rect = { ...from };
      if (grip === 'move') {
        to.x += dx;
        to.y += p.y - start.y;
      } else if (typeof grip === 'number') {
        settings.columns = moveColumnSide(sheet, from, grip, dx);
        delete settings.width;
        to.w = table.rect(sheet)?.w ?? from.w;
        // Its left side stays where it is, or its right side against the edge of the sheet.
        to.x = Math.min(from.x, sheet.x + sheet.w - to.w);
      } else {
        const end = from.x + from.w;
        // To the sheet's edge at most; the layout holds the least width.
        const wide =
          grip === 'left'
            ? Math.min(from.w - dx, end - sheet.x)
            : Math.min(from.w + dx, sheet.x + sheet.w - from.x);
        if (ownColumns) settings.columns = stretchColumns(from, wide);
        else settings.width = Math.max(1, Math.round(wide));
        to.w = table.rect(sheet)?.w ?? from.w;
        // The other side stays where it is.
        if (grip === 'left') to.x = end - to.w;
      }
      settings.place = placeTable(sheet, to, table.home(sheet));
      renderPageFrame();
    };
    const onUp = (): void => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (dragging) appState.markDirty();
      dragging = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };
  workspaceEl.addEventListener('mousedown', onPress, true);

  workspaceEl.addEventListener(
    'dblclick',
    (e) => {
      const hold = holdAt(e);
      if (!hold && !onLogo(e)) return;
      e.stopPropagation();
      if (typeof hold?.grip === 'number') {
        // As in a spreadsheet: the column takes the width of its longest text.
        const { table, grip, sheet, rect: from } = hold;
        const settings = table.settings();
        settings.columns = fitColumn(from, grip);
        delete settings.width;
        const w = table.rect(sheet)?.w ?? from.w;
        const atEdge = sheet.x + sheet.w - from.x - from.w < 1;
        const x = atEdge ? from.x + from.w - w : Math.min(from.x, sheet.x + sheet.w - w);
        settings.place = placeTable(sheet, { ...from, x, w }, table.home(sheet));
        appState.markDirty();
      } else if (hold) hold.table.edit();
      else void chooseLogo();
    },
    true,
  );

  workspaceEl.addEventListener(
    'contextmenu',
    (e) => {
      const table = holdAt(e)?.table;
      if (!table && !onLogo(e)) return;
      e.preventDefault();
      e.stopPropagation();
      if (!table) {
        const mine = ownLogo();
        showContextMenu(e.clientX, e.clientY, [
          { label: 'Choose logo…', onClick: () => void chooseLogo() },
          ...(mine && mine !== appState.logo
            ? [{ label: 'Your own logo', onClick: () => setLogo(mine) }]
            : []),
          ...(appState.logo
            ? [{ label: 'PneuGineer logo', onClick: () => setLogo(undefined) }]
            : []),
          { label: 'Hide the logo', onClick: () => setLogoShown(false) },
        ]);
        return;
      }
      const settings = table.settings();
      const change = (fn: () => void) => () => {
        fn();
        appState.markDirty();
      };
      showContextMenu(e.clientX, e.clientY, [
        { label: table.editLabel, onClick: table.edit },
        ...(settings.place
          ? [{ label: table.homeLabel, onClick: change(() => delete settings.place) }]
          : []),
        ...(settings.width || settings.columns
          ? [
              {
                label: 'Automatic widths',
                onClick: change(() => {
                  delete settings.width;
                  delete settings.columns;
                }),
              },
            ]
          : []),
        { label: 'Hide the table', onClick: change(() => (settings.show = false)) },
      ]);
    },
    true,
  );
}

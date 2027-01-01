import { appState } from '../app/AppState';
import { canEdit } from '../app/modes';
import { bomRect, placeAt, type Rect } from './bomSheet';
import { openBomWindow } from './bomWindow';
import { showContextMenu } from '../interaction/contextMenu';
import { bomSheet, renderPageFrame } from './pageFrame';
import type { ViewportAdapter } from './viewport';

/** Moving the bill of materials on the page frame, and changing its width by its sides. */

/** How near a side takes hold of it, px on the screen. */
const SIDE = 7;
type Grip = 'move' | 'left' | 'right';

/** The table lies under the layers of the diagram, so the presses on the empty canvas that fall
 * within it are taken here, ahead of the marquee's: a part lying over the table keeps its own. */
export function initBomSheetDrag(
  workspaceEl: HTMLElement,
  connLayer: SVGSVGElement,
  viewport: ViewportAdapter,
): void {
  function gripAt(e: MouseEvent): Grip | null {
    if (e.target !== connLayer && e.target !== workspaceEl) return null;
    if (!appState.bom.show || !canEdit(appState.mode)) return null;
    const sheet = bomSheet();
    const r = sheet && bomRect(sheet);
    if (!r) return null;
    const p = viewport.clientToWorld(e.clientX, e.clientY);
    const side = SIDE / viewport.getTransform().scale;
    if (p.y < r.y || p.y > r.y + r.h || p.x < r.x - side || p.x > r.x + r.w + side) return null;
    if (p.x <= r.x + side) return 'left';
    return p.x >= r.x + r.w - side ? 'right' : 'move';
  }

  let dragging = false;
  workspaceEl.addEventListener('mousemove', (e) => {
    if (dragging) return;
    const grip = e.buttons === 0 ? gripAt(e) : null;
    workspaceEl.classList.toggle('overBomTable', grip === 'move');
    workspaceEl.classList.toggle('overBomSide', grip === 'left' || grip === 'right');
  });

  const onPress = (e: MouseEvent): void => {
    // Alt + left moves the view (ui/viewport.ts).
    if (e.button !== 0 || e.altKey) return;
    const grip = gripAt(e);
    const sheet = bomSheet();
    const from = sheet && bomRect(sheet);
    if (!grip || !sheet || !from) return;
    e.preventDefault();
    // A field being typed in is done with.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    e.stopPropagation();
    const start = viewport.clientToWorld(e.clientX, e.clientY);

    const onMove = (ev: MouseEvent): void => {
      if (!dragging && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;
      dragging = true;
      const p = viewport.clientToWorld(ev.clientX, ev.clientY);
      const dx = p.x - start.x;
      const to: Rect = { ...from };
      if (grip === 'move') {
        to.x += dx;
        to.y += p.y - start.y;
      } else {
        const end = from.x + from.w;
        // To the sheet's edge at most; layOut holds the least width.
        const wide =
          grip === 'left'
            ? Math.min(from.w - dx, end - sheet.x)
            : Math.min(from.w + dx, sheet.x + sheet.w - from.x);
        appState.bom.width = Math.max(1, Math.round(wide));
        to.w = bomRect(sheet)?.w ?? from.w;
        // The other side stays where it is.
        if (grip === 'left') to.x = end - to.w;
      }
      appState.bom.place = placeAt(sheet, to);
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
      if (!gripAt(e)) return;
      e.stopPropagation();
      openBomWindow();
    },
    true,
  );

  workspaceEl.addEventListener(
    'contextmenu',
    (e) => {
      if (!gripAt(e)) return;
      e.preventDefault();
      e.stopPropagation();
      const { bom } = appState;
      const reset = (key: 'place' | 'width') => () => {
        delete bom[key];
        appState.markDirty();
      };
      showContextMenu(e.clientX, e.clientY, [
        { label: 'Bill of materials…', onClick: openBomWindow },
        ...(bom.place ? [{ label: 'Back to the title block', onClick: reset('place') }] : []),
        ...(bom.width ? [{ label: 'Automatic width', onClick: reset('width') }] : []),
        {
          label: 'Hide the table',
          onClick: () => {
            bom.show = false;
            appState.markDirty();
          },
        },
      ]);
    },
    true,
  );
}

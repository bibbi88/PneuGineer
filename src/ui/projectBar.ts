import { renderPageFrame } from './pageFrame';
import type { ComponentFactoryContext } from '../components/registry';
import type { ViewportAdapter } from './viewport';
import { openExportDialog } from './exportDialog';
import { openExportManyDialog } from './exportManyDialog';
import { iconButton } from './iconButton';
import { EXAMPLES } from '../persistence/examples';
import { loadProject, serializeProject } from '../persistence/project';
import { circuitLink } from '../app/startLink';
import { getComponentView } from '../app/componentView';
import { showToast } from './toast';
import { zoomToFit } from '../interaction/zoomToFit';
import { appState } from '../app/AppState';
import { canEdit } from '../app/modes';
import {
  activeDocumentId,
  activeDocument,
  activeNameChanged,
  isDocumentEmpty,
  listDocuments,
  newDocument,
  prepareToOpen,
} from '../app/documents';
import { openStartScreen } from './startScreen';
import { createFileActions } from './fileActions';
import { createSaveButton } from './saveButton';
import { canWriteBack, fileHandles } from '../app/fileHandles';
import { attachDropdown, menuArrowButton } from './dropdownMenu';
import { showContextMenu, type ContextMenuItem } from '../interaction/contextMenu';
import { initLabView, setLabView } from './labView';
import { Modes } from '../app/modes';

/** A narrow ▾ button beside a toolbar button, opening a menu of related actions under it. */
function menuArrow(label: string, items: () => ContextMenuItem[]): HTMLButtonElement {
  const btn = iconButton('chevronDown', label, () => {
    const r = btn.getBoundingClientRect();
    showContextMenu(r.left, r.bottom + 2, items());
  });
  btn.classList.add('iconBtn--menuArrow');
  return btn;
}

function splitButton(main: HTMLButtonElement, arrow: HTMLButtonElement): HTMLElement {
  const wrap = document.createElement('span');
  wrap.className = 'splitButton';
  wrap.append(main, arrow);
  return wrap;
}

/** "just now", "5 min ago", "3 h ago", "2 days ago". */
function timeAgo(at: number): string {
  const s = Math.max(0, (Date.now() - at) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

/** World px kept free right of an example's drawing for its readouts (see zoomToFit). */
const EXAMPLE_READOUT_ROOM = 60;

export interface ProjectBarRefs {
  getName(): string;
  setName(name: string): void;
  /** The desktop app's start screen (ui/startScreen.ts). */
  showStartScreen?(): void;
}

/** The toolbar's project section: new, save, load, export and the examples. The project's name
 * (its tab's name) is kept here - the tabs, the inspector's own "Project name" row and the page
 * frame's title block all read and write it through the refs returned here. */
export function renderProjectBar(
  container: HTMLElement,
  ctx: ComponentFactoryContext,
  viewport: ViewportAdapter,
  connLayer: SVGSVGElement,
  frameLayer: SVGSVGElement,
  workspaceEl: HTMLElement,
): ProjectBarRefs {
  // The project's name is its tab's name (double-click the tab to rename it, or use the
  // inspector's Project name): what Save proposes as the file name, the title block shows and
  // an export is called. No field of its own in the toolbar.
  let projectName = 'project';

  // A new, empty circuit in a tab of its own - the same as the tab bar's +.
  const newBtn = iconButton('newDocument', 'New circuit', () => newDocument(), 'New');

  // Save, Open and Export, and their ▾ menus - files on disk in the desktop app, downloads and
  // the browser's pickers in a browser (see fileActions.ts).
  const files = createFileActions({
    ctx,
    viewport,
    connLayer,
    frameLayer,
    getName: () => projectName || 'project',
    setName: (name) => {
      projectName = name;
      activeNameChanged();
      renderPageFrame();
    },
  });

  // Save: one button and its menu (Save, Save as…, Save all) - saveButton.ts.
  const saveButton = createSaveButton(files);

  const loadBtn = iconButton(
    'folderOpen',
    'Open project (Ctrl+O)',
    () => void files.open(),
    'Open',
  );

  const openExport = (): void =>
    openExportDialog(projectName || 'project', connLayer, frameLayer, viewport, workspaceEl);
  const exportBtn = iconButton('download', 'Export image…', openExport, 'Export');
  const exportMenu = menuArrow('More ways to export', () => [
    { label: 'Export…', onClick: openExport },
    {
      label:
        listDocuments().length > 1
          ? `Export several circuits (${listDocuments().length} open)…`
          : 'Export several circuits…',
      onClick: () => openExportManyDialog(connLayer, frameLayer),
    },
    {
      label: 'Copy link to this circuit',
      onClick: () => void copyCircuitLink(false),
    },
    {
      label: 'Copy presentation link (PowerPoint, web pages)',
      onClick: () => void copyCircuitLink(true),
    },
    {
      label: 'Copy presentation link, cutaway view',
      onClick: () => void copyCircuitLink(true, true),
    },
  ]);

  /** A link that opens this circuit as it is now - the whole circuit rides in the link, so
   * nothing has to be uploaded anywhere (app/startLink.ts). The presentation link shows only the
   * canvas and the simulation controls, for a PowerPoint web-viewer add-in or an iframe. */
  async function copyCircuitLink(
    present: boolean,
    cutaway = getComponentView() === 'cutaway',
  ): Promise<void> {
    let link: string;
    try {
      // In the view it's being looked at in (a link copied in the cutaway view opens in it), or
      // the cutaway view asked for.
      link = await circuitLink(serializeProject(projectName || 'project'), { present, cutaway });
    } catch (err) {
      window.alert(`Couldn't make a link (${err instanceof Error ? err.message : String(err)}).`);
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      const view = cutaway ? ', opening in the cutaway view' : '';
      showToast(
        present
          ? `Presentation link copied${view} - in PowerPoint: paste it into a Web Viewer 2.0 add-in`
          : `Link copied${view}`,
      );
    } catch {
      // No clipboard (an older browser, or not allowed): shown for copying by hand.
      window.prompt('Copy this link:', link);
    }
  }

  /** Opens example `index` (from the menu or the start screen). */
  function openExample(index: number): void {
    const ex = EXAMPLES[index];
    if (!ex || !canEdit(appState.mode)) return;
    const file = ex.file();
    prepareToOpen();
    // An example is a new circuit: it doesn't belong to the file this tab may have come from, so
    // Save asks where to put it instead of writing over that file.
    fileHandles.delete(activeDocumentId());
    loadProject(file, ctx, viewport);
    projectName = file.name;
    activeNameChanged();
    appState.markDirty();
    // Room on the right for the simulation readouts beside the right-most components.
    requestAnimationFrame(() => zoomToFit(viewport, workspaceEl, EXAMPLE_READOUT_ROOM));
  }
  // Open, and under its ▾ the most recently opened files and the examples - ready-made
  // circuits, opened in a new document (or, if the setting is off, replacing whatever is on the
  // canvas: Undo brings it back).
  const openArrow = menuArrowButton('Recent files and examples');
  const openControl = document.createElement('span');
  openControl.className = 'splitButton openControl';
  openControl.append(loadBtn, openArrow);
  attachDropdown(openControl, openArrow, 'Open', (b) => {
    const recent = document.createElement('div');
    recent.className = 'menuSection';
    recent.append(b.heading('Recent files'), b.note('…'));
    void files.recentFiles(5).then((list) => {
      recent.replaceChildren(b.heading('Recent files'));
      if (list.length === 0) {
        recent.appendChild(
          b.note(
            files.isDesktop || canWriteBack()
              ? 'No recent files yet.'
              : 'Recent files need Chrome, Edge or the desktop app.',
          ),
        );
      }
      for (const f of list) {
        recent.appendChild(
          b.row({
            icon: 'document',
            title: f.name,
            hint: f.detail || `Last opened or saved ${timeAgo(f.at)}`,
            run: () => void f.open(),
          }),
        );
      }
    });
    const examplesList = document.createElement('div');
    examplesList.className = 'menuSection menuScroll';
    EXAMPLES.forEach((ex, i) => {
      examplesList.appendChild(
        b.row({ icon: 'newDocument', title: ex.title, compact: true, run: () => openExample(i) }),
      );
    });
    return [
      b.row({
        icon: 'folderOpen',
        title: 'Open…',
        hint: 'A project file from your computer',
        keys: ['Ctrl', 'O'],
        run: () => void files.open(),
      }),
      recent,
      b.heading('Examples'),
      examplesList,
    ];
  });

  // PneuGineer Lab (prototype): every tab's circuit built from real parts on a training plate.
  // Lab switches the window to the tabs' labs (ui/labView.ts); the Lab's own button comes back.
  initLabView({
    fillCircuit: (file, name) => {
      loadProject(file, ctx, viewport);
      projectName = name;
      activeNameChanged();
      renderPageFrame();
      appState.markDirty();
      showToast('The schematic drawn from the plate is now this tab’s circuit');
    },
    save: () => void files.save(),
    viewChanged: (on) => labBtn.classList.toggle('active', on),
  });
  const labBtn = iconButton(
    'lab',
    'Lab - show this tab as its lab: the circuit built from real parts on a training plate (PneuGineer Lab, prototype). Saved beside the circuit as a .pglab',
    () => {
      if (!canEdit(appState.mode)) appState.setMode(Modes.STOP);
      // A tab without a lab yet: start one, or open the lab file kept beside its circuit
      // (the browser can't look in the circuit's folder by itself; the desktop app already did).
      const doc = activeDocument();
      if (doc?.lab) {
        setLabView(true);
        return;
      }
      const r = labBtn.getBoundingClientRect();
      showContextMenu(r.left, r.bottom + 4, [
        { label: 'New lab - an empty plate', onClick: () => setLabView(true) },
        {
          label: 'Open lab file… (.pglab, or a task .pglabtsk)',
          onClick: () => void files.openLabForTab(),
        },
      ]);
    },
    'Lab',
  );

  container.append(newBtn, openControl, saveButton, splitButton(exportBtn, exportMenu), labBtn);

  return {
    showStartScreen: () =>
      openStartScreen(
        {
          newCircuit: () => {
            // The app opens with one empty circuit: that's the new one.
            if (!isDocumentEmpty(activeDocumentId())) newDocument();
          },
          open: () => files.open(),
          openRecent: (path) => files.openRecent(path),
          examples: EXAMPLES.map((ex, i) => ({ title: ex.title, open: () => openExample(i) })),
        },
        __APP_VERSION__,
      ),
    getName: () => projectName || 'project',
    setName: (name: string) => {
      projectName = name;
      activeNameChanged();
      renderPageFrame();
    },
  };
}

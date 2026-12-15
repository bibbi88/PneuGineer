/**
 * PneuGineer Lab (prototype), in the same window. Every tab has a circuit and can have a lab:
 * the same circuit built from real parts on a training plate. Each tab shows one of the two -
 * Schematic or Lab - and remembers which (app/documents.ts, mode): the Lab button turns the active
 * tab to its lab, the Lab's Schematic button back. One row of tabs; a lab is made only by
 * turning a tab to it and building something.
 *
 * The Lab page (src/lab/pneugineer-lab-proto.html, inlined into the build) fills the window over
 * PneuGineer, which stays as it was underneath. It draws the tabs where PneuGineer does (above
 * the plate, or a list in its side panel) and hands every click on them back here; it follows
 * PneuGineer's theme. A lab's plate lives with its document (app/documents.ts): the Lab sends it
 * on every change and gets it back whenever the tab is shown. Saving a circuit saves its lab
 * beside it, under the same name as a .pglab (ui/fileActions.ts).
 *
 * Messages:
 *   to the Lab:   { source: 'pneugineer', type: 'show' | 'docs' | 'theme' | 'rename', ... }
 *   from the Lab: { source: 'pneugineer-lab', type: 'ready' | 'state' | 'back' | 'generated'
 *                   | 'doc' | 'theme' | 'save' | 'settings', ... }
 */
import labHtml from '../lab/pneugineer-lab-proto.html?raw';
import type { ProjectFileV1 } from '../persistence/schema';
import { migrate } from '../persistence/migrations';
import {
  activeDocument,
  documentFile,
  listDocuments,
  newDocument,
  onDocumentsChange,
  renameDocument,
  setDocumentLocked,
  setDocumentMode,
  setLabState,
  switchDocument,
} from '../app/documents';
import {
  askToCloseDocument,
  documentsShown,
  setLinkedTabItem,
  showDocumentMenu,
} from './documentTabs';
import { getSettings, onSettingsChange, updateSettings } from '../app/settings';
import { electricalParts } from '../app/labLink';
import { openSettingsDialog } from './settingsDialog';

export interface LabHost {
  /** Puts `file` (drawn by the Lab from its plate) into the active tab, whose circuit is empty. */
  fillCircuit(file: ProjectFileV1, name: string): void;
  /** Saves the active tab - its circuit and, beside it, its lab. */
  save(): void;
  /** The Lab view was switched on or off (the Lab button shows which). */
  viewChanged(on: boolean): void;
}

let overlay: HTMLDivElement | null = null;
let frame: HTMLIFrameElement | null = null;
let ready = false;
/** The tab the Lab shows, and its circuit as last sent (sent again only when it changed). */
let shownId: string | null = null;
let shownCircuit = '';
let host: LabHost | null = null;
/** A task (.pglabtsk text) for a new tab, until the Lab first shows it. */
const pendingTask = new Map<string, string>();

function ensureOverlay(): void {
  if (overlay) return;
  overlay = document.createElement('div');
  overlay.className = 'labOverlay';
  overlay.hidden = true;
  frame = document.createElement('iframe');
  frame.className = 'labFrame';
  frame.title = 'PneuGineer Lab';
  // The Lab's 3D view can enter VR (WebXR) from inside the frame.
  frame.allow = 'xr-spatial-tracking *; fullscreen *';
  frame.srcdoc = labHtml;
  overlay.append(frame);
  document.body.appendChild(overlay);
  window.addEventListener('message', onMessage);
}

function post(msg: Record<string, unknown>): void {
  frame?.contentWindow?.postMessage({ source: 'pneugineer', ...msg }, '*');
}

/** The documents and where they are shown, and the theme - for the Lab to draw as PneuGineer. */
function sendLook(): void {
  if (!ready) return;
  const settings = getSettings();
  const active = activeDocument()?.id;
  post({
    type: 'docs',
    place: settings.docsPlace,
    shown: documentsShown(),
    list: listDocuments().map((d) => ({
      id: d.id,
      name: d.name,
      active: d.id === active,
      lab: d.mode === 'lab',
      hasLab: d.labEmpty === false,
      locked: !!d.locked,
    })),
  });
  post({ type: 'theme', theme: settings.theme });
}

/** Shows the active tab's lab, with its circuit as the schematic - or PneuGineer itself. */
function sync(): void {
  const doc = activeDocument();
  host?.viewChanged(doc?.mode === 'lab');
  showTaskBanner(doc && doc.mode !== 'lab' ? taskOf(doc.lab) : null);
  if (!doc || doc.mode !== 'lab') {
    if (overlay && !overlay.hidden) {
      overlay.hidden = true;
      document.body.classList.remove('labOpen');
    }
    shownId = null;
    return;
  }
  ensureOverlay();
  sendLook();
  overlay!.hidden = false;
  document.body.classList.add('labOpen');
  frame?.focus();
  if (!ready) return;
  const file = documentFile(doc.id);
  const circuit = file ? JSON.stringify(file) : '';
  if (shownId === doc.id && circuit === shownCircuit) return;
  const electrical = file ? electricalParts(file) : [];
  const task = pendingTask.get(doc.id);
  pendingTask.delete(doc.id);
  post({
    type: 'show',
    id: doc.id,
    task,
    // The plate only when switching tab: the Lab has the one it shows.
    data: shownId === doc.id ? undefined : (doc.lab ?? null),
    name: doc.name,
    circuit: file && file.comps.length > 0 && electrical.length === 0 ? file : null,
    electrical,
  });
  shownId = doc.id;
  shownCircuit = circuit;
}

interface LabMessage {
  source?: string;
  type?: string;
  id?: string;
  data?: string;
  empty?: boolean;
  file?: unknown;
  name?: unknown;
  theme?: unknown;
  text?: unknown;
  action?: string;
  x?: number;
  y?: number;
}

function onMessage(e: MessageEvent): void {
  if (!frame || e.source !== frame.contentWindow) return;
  const m = e.data as LabMessage;
  if (!m || m.source !== 'pneugineer-lab') return;
  if (m.type === 'ready') {
    ready = true;
    shownId = null;
    sync();
  } else if (m.type === 'state' && typeof m.id === 'string' && typeof m.data === 'string') {
    setLabState(m.id, m.data, m.empty !== false);
  } else if (m.type === 'back') {
    setLabView(false);
  } else if (m.type === 'openTask' && typeof m.text === 'string') {
    openTaskTab(m.text, typeof m.name === 'string' ? m.name : 'Task');
  } else if (m.type === 'settings') {
    openSettingsDialog();
  } else if (m.type === 'save') {
    host?.save();
  } else if (m.type === 'theme') {
    if (m.theme === 'light' || m.theme === 'dark') updateSettings({ theme: m.theme });
  } else if (m.type === 'doc') {
    onDocAction(m);
  } else if (m.type === 'generated') {
    let file: ProjectFileV1;
    try {
      file = migrate(m.file);
    } catch (err) {
      window.alert(
        `The schematic couldn't be made (${err instanceof Error ? err.message : String(err)}).`,
      );
      return;
    }
    const doc = activeDocument();
    if (!doc) return;
    const name = doc.name;
    if ((documentFile(doc.id)?.comps.length ?? 0) === 0) {
      // The tab's circuit is empty: the schematic drawn from the plate becomes it.
      host?.fillCircuit({ ...file, name }, name);
    } else {
      // The tab has a circuit already: a new tab with the drawn one, and this plate as its lab.
      const twin = newDocument(`${name} (from the plate)`, {
        ...file,
        name: `${name} (from the plate)`,
      });
      twin.lab = doc.lab;
      twin.labEmpty = doc.labEmpty;
      twin.mode = 'lab';
    }
    shownId = null;
    queueMicrotask(sync);
  }
}

/** A click on a tab (or a row of the list) in the Lab. The Lab fills the window from its
 * top-left corner, so its coordinates are the window's. */
function onDocAction(a: LabMessage & { name?: unknown }): void {
  const doc = listDocuments().find((d) => d.id === a.id);
  const x = a.x ?? 0;
  const y = a.y ?? 0;
  if (a.action === 'new') newDocument();
  else if (!doc) return;
  else if (a.action === 'switch') switchDocument(doc.id);
  else if (a.action === 'close') askToCloseDocument(doc, x, y);
  else if (a.action === 'rename' && typeof a.name === 'string' && a.name)
    renameDocument(doc.id, a.name);
  else if (a.action === 'menu')
    showDocumentMenu(doc, x, y, () => post({ type: 'rename', id: doc.id }));
}

/** Whether the active tab shows its lab. */
export function isLabView(): boolean {
  return activeDocument()?.mode === 'lab';
}

/** Turns the active tab to its lab, or back to its circuit. */
export function setLabView(on: boolean): void {
  const doc = activeDocument();
  if (!doc) return;
  shownId = null;
  setDocumentMode(doc.id, on ? 'lab' : undefined);
}

/** Sets the Lab up: it follows the active tab from here on. */
export function initLabView(labHost: LabHost): void {
  host = labHost;
  // Every tab's menu: the linked tab in the other view.
  setLinkedTabItem((doc) => ({
    label: doc.mode === 'lab' ? 'Show the schematic' : 'Show the lab',
    onClick: () => {
      if (activeDocument()?.id !== doc.id) switchDocument(doc.id);
      setLabView(doc.mode !== 'lab');
    },
  }));
  // After the documents have settled.
  onDocumentsChange(() => queueMicrotask(sync));
  onSettingsChange(sendLook);
}

interface TaskInfo {
  title: string;
  text: string;
  schemMode: 'given' | 'draw' | 'none';
}

/** The task in a lab's plate, if it has one (cached: the plate text changes as it is built). */
let taskCache: { lab: string | undefined; task: TaskInfo | null } = { lab: undefined, task: null };
function taskOf(lab: string | undefined): TaskInfo | null {
  if (lab === taskCache.lab) return taskCache.task;
  let task: TaskInfo | null = null;
  try {
    const t = lab ? (JSON.parse(lab) as { task?: Partial<TaskInfo> }).task : undefined;
    if (t && typeof t.title === 'string')
      task = { title: t.title, text: t.text ?? '', schemMode: t.schemMode ?? 'none' };
  } catch {
    task = null;
  }
  taskCache = { lab, task };
  return task;
}

/** The tab's task over its schematic: what to do there (draw it, or build from it in the Lab). */
let banner: HTMLDivElement | null = null;
function showTaskBanner(task: TaskInfo | null): void {
  const ws = document.querySelector('.workspace');
  if (!task || !ws) {
    if (banner) banner.hidden = true;
    return;
  }
  if (!banner) {
    banner = document.createElement('div');
    banner.className = 'taskBanner';
    ws.appendChild(banner);
  }
  banner.hidden = false;
  const what = {
    given: 'Build this circuit on the plate - Lab. The schematic is locked.',
    draw: 'Draw the schematic of the plate here - Lab shows the plate.',
    none: 'Design the circuit here and build it in the Lab.',
  }[task.schemMode];
  banner.replaceChildren();
  const h = document.createElement('b');
  h.textContent = `Task: ${task.title}`;
  const p = document.createElement('span');
  p.textContent = task.text;
  const w = document.createElement('small');
  w.textContent = what;
  const go = document.createElement('button');
  go.type = 'button';
  go.textContent = 'Lab';
  go.title = 'Show the lab';
  go.addEventListener('click', () => setLabView(true));
  banner.append(h, p, w, go);
}

/**
 * Opens a task (.pglabtsk) as a tab of its own, shown in the Lab: its schematic, if given, is the
 * tab's circuit - locked; the Lab starts the task (its kit, start plate and level) on the plate.
 */
export function openTaskTab(text: string, fileName: string): void {
  let j: { title?: string; schemMode?: string; schem?: { kind?: string; file?: unknown } | null };
  try {
    j = JSON.parse(text) as typeof j;
  } catch {
    window.alert(`${fileName} isn't a PneuGineer Lab task.`);
    return;
  }
  const given = (j.schemMode ?? (j.schem ? 'given' : 'none')) === 'given';
  const title = j.title || fileName.replace(/\.pglabtsk$/i, '');
  let circuit: ProjectFileV1 | undefined;
  if (given && j.schem?.kind === 'pgcl') {
    try {
      circuit = { ...migrate(j.schem.file), name: title };
    } catch {
      circuit = undefined;
    }
  }
  const doc = newDocument(title, circuit);
  if (given && circuit) setDocumentLocked(doc.id, true);
  pendingTask.set(doc.id, text);
  shownId = null;
  setDocumentMode(doc.id, 'lab');
}

import { appState } from '../app/AppState';
import {
  cleanRevision,
  nextRevision,
  REVISION_KEYS,
  type Revision,
  type RevisionKey,
} from '../app/drawingInfo';
import { makeColumnsResizable } from './columnResize';
import { createFloatingWindow, el } from './floatingWindow';

/** The drawing's revisions, for editing: the table on the page frame is drawn from them. */

const LABELS: Record<RevisionKey, string> = {
  rev: 'Rev',
  date: 'Date',
  description: 'Description',
  by: 'By',
  approved: 'Approved',
};

/** Today where the user is, yyyy-mm-dd. */
function today(): string {
  const d = new Date();
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

function setRows(rows: Revision[]): void {
  appState.revisions.rows = rows;
  appState.markDirty();
}

/** The next revision, dated today and by the project's author. */
export function addRevision(): void {
  const { rows } = appState.revisions;
  // The first one is why the table is wanted.
  if (rows.length === 0) appState.revisions.show = true;
  const rev = nextRevision(rows.at(-1)?.rev);
  setRows([...rows, cleanRevision({ rev, date: today(), by: appState.projectAuthor })]);
}

let open: { focus(): void; render(): void } | null = null;
let listening = false;

export function openRevisionsWindow(): void {
  if (open) {
    open.focus();
    return;
  }
  if (!listening) {
    listening = true;
    appState.onChange(() => open?.render());
  }
  const { win, raise } = createFloatingWindow({
    title: 'Revisions',
    storageKey: 'pneugineer.revisionsWindow',
    width: 820,
    height: 380,
    // A field still being typed in is taken with it.
    mayClose: () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && win.contains(active)) active.blur();
      return true;
    },
    onClosed: () => {
      open = null;
    },
  });

  const show = el('input');
  show.type = 'checkbox';
  show.addEventListener('change', () => {
    appState.revisions.show = show.checked;
    appState.markDirty();
  });
  const add = el('button', 'btn', 'Add revision');
  add.type = 'button';
  const body = el('tbody');
  const table = el(
    'table',
    'bomTable revisionsTable',
    el('thead', '', el('tr', '', ...REVISION_KEYS.map((k) => el('th', '', LABELS[k])), el('th'))),
    body,
  );
  makeColumnsResizable(table, 'pneugineer.revisionColumns');
  const nothing = el('p', 'bomEmpty', 'No revisions yet. The first one you add is called A.');
  const showLabel = el('label', 'bomCheck', show, 'Show on the page frame');
  win.append(el('div', 'bomBody', el('div', 'bomBar', showLabel, add), table, nothing));
  add.addEventListener('click', () => {
    addRevision();
    body.querySelector<HTMLInputElement>('tr:last-child input[aria-label="Description"]')?.focus();
  });

  /** A field for each text of the nth revision, kept while the table changes around them. */
  const fields: Array<Record<RevisionKey, HTMLInputElement>> = [];
  function addRow(): void {
    const n = fields.length;
    const row = {} as Record<RevisionKey, HTMLInputElement>;
    for (const key of REVISION_KEYS) {
      const input = el('input', 'bomField');
      input.type = key === 'date' ? 'date' : 'text';
      input.setAttribute('aria-label', LABELS[key]);
      input.addEventListener('change', () => {
        setRows(
          appState.revisions.rows.map((r, i) =>
            i === n ? cleanRevision({ ...r, [key]: input.value }) : r,
          ),
        );
      });
      row[key] = input;
    }
    const remove = el('button', 'inspectorRemoveBtn', '✕');
    remove.type = 'button';
    remove.title = 'Remove this revision';
    remove.setAttribute('aria-label', 'Remove this revision');
    remove.addEventListener('click', () => {
      setRows(appState.revisions.rows.filter((_, i) => i !== n));
    });
    fields.push(row);
    body.append(
      el('tr', '', ...REVISION_KEYS.map((k) => el('td', '', row[k])), el('td', '', remove)),
    );
  }

  function render(): void {
    const { rows } = appState.revisions;
    while (fields.length < rows.length) addRow();
    while (fields.length > rows.length) {
      fields.pop();
      body.lastElementChild?.remove();
    }
    rows.forEach((r, i) => {
      for (const key of REVISION_KEYS) {
        const input = fields[i]![key];
        if (input.value !== r[key]) input.value = r[key];
      }
    });
    table.hidden = rows.length === 0;
    nothing.hidden = rows.length > 0;
    show.checked = appState.revisions.show;
    show.disabled = appState.pageFrameSize === 'none';
    showLabel.title = show.disabled
      ? 'Choose a page frame first, under Project info in the inspector'
      : '';
  }

  render();
  open = {
    focus: () => {
      raise();
      win.focus();
    },
    render,
  };
  open.focus();
}

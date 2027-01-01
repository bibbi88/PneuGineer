import { appState } from '../app/AppState';
import {
  addOwnRow,
  buildBom,
  editHoses,
  editRow,
  hoseName,
  isHose,
  removeOwnRow,
  rowPlaces,
  setHoseListed,
  setOwnQty,
  setRowShown,
  usedValues,
  type BomRow,
} from '../bom/bom';
import { MAX_HOSE_LENGTH, readHose, readQty, type PartTextKey } from '../bom/partInfo';
import type { ComponentId, Connection } from '../core/types';
import { selectConnection, selectOnly } from '../interaction/selection';
import { balloonsOn, bomIsShown, rowBalloon, setRowBalloon } from '../bom/balloons';
import { bomAsTable, usesDecimalComma, type TableFormat } from '../bom/bomTable';
import { saveBomCsv, saveBomPdf } from '../persistence/exportBom';
import { attachDropdown, type DropdownBuilder } from './dropdownMenu';
import { makeColumnsResizable } from './columnResize';
import { createFloatingWindow, el } from './floatingWindow';
import { createIcon } from './icons';
import { projectName } from './pageFrame';
import { openPartListWindow, type PartTarget } from './partListWindow';
import { showToast } from './toast';

/** Common sizes of plastic tubing, outer/inner diameter in mm. */
export const HOSE_SIZES = ['4/2.5', '6/4', '8/6', '10/8', '12/9'];

/** A row of a table that stays in place while its contents change, so that the field being
 * typed in keeps its focus. */
interface LiveRow<T> {
  el: HTMLTableRowElement;
  update(data: T): void;
}

/** Brings the rows of `body` in line with `items`, reusing those already there. */
function syncRows<T>(
  body: HTMLElement,
  live: Map<string, LiveRow<T>>,
  items: Array<[key: string, data: T]>,
  create: () => LiveRow<T>,
): void {
  const wanted = new Set(items.map(([key]) => key));
  for (const [key, row] of live) {
    if (wanted.has(key)) continue;
    row.el.remove();
    live.delete(key);
  }
  items.forEach(([key, data], i) => {
    let row = live.get(key);
    if (!row) {
      row = create();
      live.set(key, row);
    }
    row.update(data);
    // Moved only when out of place: moving a row takes the focus from it.
    if (body.children[i] !== row.el) body.insertBefore(row.el, body.children[i] ?? null);
  });
}

function textField(label: string, list: string, commit: (value: string) => void) {
  const input = el('input', 'bomField');
  input.type = 'text';
  input.setAttribute('aria-label', label);
  if (list) input.setAttribute('list', list);
  input.addEventListener('change', () => commit(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') input.blur();
  });
  return {
    input,
    show(value: string, placeholder = ''): void {
      if (input.value !== value) input.value = value;
      input.placeholder = placeholder;
    },
  };
}

function checkbox(label: string, commit: (on: boolean) => void): HTMLInputElement {
  const box = el('input');
  box.type = 'checkbox';
  box.setAttribute('aria-label', label);
  box.addEventListener('change', () => commit(box.checked));
  return box;
}

function rowKey(row: BomRow): string {
  const { source } = row;
  if (source.kind === 'own') return `own:${appState.bom.rows.indexOf(source.row)}`;
  if (source.kind === 'silencers') return 'silencers';
  return `${source.kind}:${source.items[0]?.id ?? ''}`;
}

/** Selects a part on the canvas - which also opens it in the inspector. */
function placeButton(id: ComponentId, kind: 'component' | 'hose', name: string): HTMLElement {
  const btn = el('button', 'bomPlace', name);
  btn.type = 'button';
  btn.title = 'Select it in the diagram';
  btn.addEventListener('click', () => (kind === 'hose' ? selectConnection(id) : selectOnly(id)));
  return btn;
}

const MAX_PLACES = 8;

function createListRow(): LiveRow<BomRow> {
  let row: BomRow;
  const edit = (key: PartTextKey) => (value: string) => editRow(row, { [key]: value });
  const show = checkbox('Show in the list', (on) => setRowShown(row, on));
  const balloon = checkbox('Balloon in the diagram', (on) => setRowBalloon(row, on));
  const pos = el('td');
  const qty = el('td', 'bomQty');
  const ownQty = el('input', 'bomField');
  ownQty.type = 'number';
  ownQty.min = '1';
  ownQty.setAttribute('aria-label', 'Quantity');
  ownQty.addEventListener('change', () => {
    if (row.source.kind === 'own') setOwnQty(row.source.row, readQty(ownQty.value));
  });
  const description = textField('Description', '', edit('description'));
  const manufacturer = textField('Manufacturer', 'bomManufacturers', edit('manufacturer'));
  const orderCode = textField('Order code', 'bomOrderCodes', edit('orderCode'));
  const choose = chooseButton(() => {
    const { source } = row;
    if (source.kind === 'own') return { own: appState.bom.rows.indexOf(source.row) };
    if (source.kind === 'silencers') return 'silencers';
    return { ids: source.items.map((i) => i.id) };
  });
  const note = textField('Note', '', edit('note'));
  const places = el('td', 'bomPlaces');
  const tr = el(
    'tr',
    '',
    el('td', '', show),
    el('td', '', balloon),
    pos,
    qty,
    ...[description, manufacturer].map((f) => el('td', '', f.input)),
    el('td', '', el('div', 'bomCode', orderCode.input, choose)),
    el('td', '', note.input),
    places,
  );
  return {
    el: tr,
    update(data) {
      row = data;
      tr.classList.toggle('bomOff', !row.shown);
      show.checked = row.shown;
      const has = rowBalloon(row);
      balloon.hidden = has === null;
      balloon.checked = has === true;
      balloon.indeterminate = has === 'some';
      balloon.disabled = !balloonsOn() || !row.shown;
      balloon.title = balloonsOn() ? '' : 'Switch on Show balloons first';
      pos.textContent = row.pos === null ? '–' : String(row.pos);
      if (row.source.kind === 'own') {
        if (!ownQty.isConnected) qty.replaceChildren(ownQty);
        if (ownQty.value !== row.qty) ownQty.value = row.qty;
      } else qty.textContent = row.qty;
      description.show(row.description, row.source.kind === 'own' ? 'Description' : '');
      manufacturer.show(row.manufacturer);
      orderCode.show(row.orderCode);
      note.show(row.note);

      if (row.source.kind === 'own') {
        const remove = el('button', 'inspectorRemoveBtn', '✕');
        remove.type = 'button';
        remove.title = 'Remove this row';
        remove.setAttribute('aria-label', 'Remove this row');
        remove.addEventListener('click', () => {
          if (row.source.kind === 'own') removeOwnRow(row.source.row);
        });
        places.replaceChildren(remove);
        return;
      }
      if (row.source.kind === 'hoses' && row.source.items.length > 1) {
        places.textContent = `${row.source.items.length} hoses`;
        return;
      }
      const all = rowPlaces(row);
      places.replaceChildren(
        ...all
          .slice(0, MAX_PLACES)
          .map((p, i) =>
            placeButton(p.id, p.kind, p.name || (all.length > 1 ? `Find ${i + 1}` : 'Find')),
          ),
        ...(all.length > MAX_PLACES ? [` +${all.length - MAX_PLACES}`] : []),
      );
    },
  };
}

function chooseButton(target: () => PartTarget): HTMLElement {
  const btn = el('button', 'bomChoose', '…');
  btn.type = 'button';
  btn.title = 'Choose from your parts lists';
  btn.setAttribute('aria-label', 'Choose from your parts lists');
  btn.addEventListener('click', () => openPartListWindow(target()));
  return btn;
}

function createHoseRow(): LiveRow<Connection> {
  let conn: Connection;
  const edit = (key: PartTextKey) => (value: string) => {
    conn.hose = readHose({ ...conn.hose, [key]: value });
    appState.markDirty();
  };
  const show = checkbox('Show in the list', (on) => {
    setHoseListed(conn, on);
    appState.markDirty();
  });
  const place = el('td', 'bomPlaces');
  const size = textField('Size', 'bomHoseSizes', (v) => editHoses([conn], { size: v }));
  const length = el('input', 'bomField');
  length.type = 'number';
  length.min = '0';
  length.max = String(MAX_HOSE_LENGTH);
  length.step = '0.1';
  length.setAttribute('aria-label', 'Length in metres');
  length.addEventListener('change', () =>
    editHoses([conn], { length: length.value === '' ? null : Number(length.value) }),
  );
  const manufacturer = textField('Manufacturer', 'bomManufacturers', edit('manufacturer'));
  const orderCode = textField('Order code', 'bomOrderCodes', edit('orderCode'));
  const note = textField('Note', '', edit('note'));
  const tr = el(
    'tr',
    '',
    el('td', '', show),
    place,
    ...[size.input, length, manufacturer.input, orderCode.input, note.input].map((f) =>
      el('td', '', f),
    ),
  );
  return {
    el: tr,
    update(data) {
      conn = data;
      const hose = conn.hose;
      tr.classList.toggle('bomOff', Boolean(hose?.hidden));
      show.checked = !hose?.hidden;
      place.replaceChildren(placeButton(conn.id, 'hose', hoseName(conn)));
      size.show(hose?.size ?? '');
      const metres = hose?.length === undefined ? '' : String(hose.length);
      if (length.value !== metres) length.value = metres;
      manufacturer.show(hose?.manufacturer ?? '');
      orderCode.show(hose?.orderCode ?? '');
      note.show(hose?.note ?? '');
    },
  };
}

function head(...labels: Array<string | Node>): HTMLElement {
  return el('thead', '', el('tr', '', ...labels.map((l) => el('th', '', l))));
}

export function fillDatalist(list: HTMLDataListElement, values: string[]): void {
  list.replaceChildren(...values.map((v) => new Option(v, v)));
}

const COMMA: TableFormat = { separator: ';', decimal: ',' };
const POINT: TableFormat = { separator: ',', decimal: '.' };

async function copyTable(): Promise<void> {
  const decimal = usesDecimalComma() ? ',' : '.';
  try {
    await navigator.clipboard.writeText(bomAsTable({ separator: '\t', decimal }));
    showToast('Copied - paste it into a spreadsheet');
  } catch {
    showToast('The browser didn’t allow copying - save it as CSV instead');
  }
}

/** The export menu: the CSV a spreadsheet here opens into columns comes first. */
function exportRows(b: DropdownBuilder): Node[] {
  const csv = [
    b.row({
      icon: 'download',
      title: 'CSV with semicolons',
      hint: 'Decimal comma, as 2,4 - for a spreadsheet set to Swedish, Finnish, German...',
      run: () => saveBomCsv(projectName(), COMMA),
    }),
    b.row({
      icon: 'download',
      title: 'CSV with commas',
      hint: 'Decimal point, as 2.4 - for a spreadsheet set to English',
      run: () => saveBomCsv(projectName(), POINT),
    }),
  ];
  return [
    b.row({
      icon: 'document',
      title: 'PDF',
      hint: 'The whole list with the project’s details, on A4',
      run: () => void saveBomPdf(projectName()),
    }),
    ...(usesDecimalComma() ? csv : csv.reverse()),
    b.row({
      icon: 'save',
      title: 'Copy',
      hint: 'To paste into a spreadsheet',
      run: () => void copyTable(),
    }),
  ];
}

let open: { focus(): void; render(): void } | null = null;
let listening = false;

/** Opens the bill of materials beside the canvas, or brings back the one open. */
export function openBomWindow(): void {
  if (open) {
    open.focus();
    return;
  }
  if (!listening) {
    listening = true;
    appState.onChange(() => open?.render());
  }

  const { win, raise } = createFloatingWindow({
    title: 'Bill of materials',
    storageKey: 'pneugineer.bomWindow',
    width: 1080,
    height: 640,
    // A field still being typed in is taken with it.
    mayClose: () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && win.contains(active)) active.blur();
      return true;
    },
    onClosed: () => {
      menu.close();
      open = null;
    },
  });

  const onFrame = checkbox('Show on the page frame', (on) => {
    appState.bom.show = on;
    appState.markDirty();
  });
  const onFrameLabel = el('label', 'bomCheck', onFrame, 'Show on the page frame');
  const balloons = checkbox('Show balloons', (on) => {
    appState.bom.balloons = on;
    appState.markDirty();
  });
  const balloonsLabel = el('label', 'bomCheck', balloons, 'Show balloons');
  const hoseMode = el('select');
  hoseMode.append(new Option('Each on its own row', 'each'), new Option('Total length', 'total'));
  hoseMode.addEventListener('change', () => {
    appState.bom.hoses = hoseMode.value === 'total' ? 'total' : 'each';
    appState.markDirty();
  });
  const addBtn = el('button', 'btn', 'Add row');
  addBtn.type = 'button';
  addBtn.title = 'For what isn’t in the diagram, such as fittings and brackets';
  addBtn.addEventListener('click', () => {
    addOwnRow();
    listBody
      .querySelector<HTMLInputElement>('tr:last-child input[aria-label="Description"]')
      ?.focus();
  });
  const partsBtn = el('button', 'btn', 'Parts lists…');
  partsBtn.type = 'button';
  partsBtn.title = 'Import lists of articles, and choose from them';
  partsBtn.addEventListener('click', () => openPartListWindow());
  const exportBtn = el('button', 'btn bomExport', 'Export', createIcon('chevronDown'));
  exportBtn.type = 'button';
  const menu = attachDropdown(exportBtn, exportBtn, 'Export the bill of materials', exportRows);
  const bar = el(
    'div',
    'bomBar',
    onFrameLabel,
    balloonsLabel,
    el('label', 'bomCheck', 'Hoses with a length', hoseMode),
    addBtn,
    partsBtn,
    exportBtn,
  );

  const listBody = el('tbody');
  const list = el(
    'table',
    'bomTable',
    head(
      'Show',
      'Balloon',
      'Pos',
      'Qty',
      'Description',
      'Manufacturer',
      'Order code',
      'Note',
      'In the diagram',
    ),
    listBody,
  );
  const nothing = el('p', 'bomEmpty', 'There is nothing in the diagram yet.');

  const hoseBody = el('tbody');
  const allSize = el('input', 'bomField');
  allSize.type = 'text';
  allSize.placeholder = '6/4';
  allSize.setAttribute('list', 'bomHoseSizes');
  allSize.setAttribute('aria-label', 'Size for the hoses without one');
  const allBtn = el('button', 'btn', 'Set where empty');
  allBtn.type = 'button';
  allBtn.title = 'Gives this size to every hose that has none';
  allBtn.addEventListener('click', () => {
    const without = appState.connections.filter((c) => isHose(c) && !c.hose?.size);
    if (allSize.value.trim() && without.length > 0) editHoses(without, { size: allSize.value });
  });
  const allHoses = checkbox('Show all hoses in the list, or none', (on) => {
    for (const c of appState.connections) if (isHose(c)) setHoseListed(c, on);
    appState.markDirty();
  });
  allHoses.title = 'All or none';
  const hoses = el(
    'details',
    'bomHoses',
    el('summary', '', 'Hoses in the diagram'),
    el(
      'p',
      'bomHint',
      'The diagram isn’t to scale, so lengths are yours to fill in. Hoses without a length are ' +
        'counted.',
    ),
    el('div', 'bomBar', el('label', 'bomCheck', 'Size (mm)', allSize), allBtn),
    el(
      'table',
      'bomTable',
      head(
        el('label', 'bomCheck', allHoses, 'Show'),
        'From → to',
        'Size (mm)',
        'Length (m)',
        'Manufacturer',
        'Order code',
        'Note',
      ),
      hoseBody,
    ),
  );
  hoses.open = true;
  makeColumnsResizable(list, 'pneugineer.bomColumns');
  const hoseTable = hoses.querySelector('table');
  if (hoseTable) makeColumnsResizable(hoseTable, 'pneugineer.hoseColumns');

  const lists = {
    manufacturer: el('datalist'),
    orderCode: el('datalist'),
    size: el('datalist'),
  };
  lists.manufacturer.id = 'bomManufacturers';
  lists.orderCode.id = 'bomOrderCodes';
  lists.size.id = 'bomHoseSizes';
  const body = el('div', 'bomBody', bar, list, nothing, hoses, ...Object.values(lists));
  win.append(body);

  const liveRows = new Map<string, LiveRow<BomRow>>();
  const liveHoses = new Map<string, LiveRow<Connection>>();

  function render(): void {
    const rows = buildBom();
    syncRows(
      listBody,
      liveRows,
      rows.map((r) => [rowKey(r), r]),
      createListRow,
    );
    const lines = appState.connections.filter(isHose);
    syncRows(
      hoseBody,
      liveHoses,
      lines.map((c) => [String(c.id), c]),
      createHoseRow,
    );
    list.hidden = rows.length === 0;
    nothing.hidden = rows.length > 0;
    hoses.hidden = lines.length === 0;
    const listed = lines.filter((c) => !c.hose?.hidden).length;
    allHoses.checked = listed > 0 && listed === lines.length;
    allHoses.indeterminate = listed > 0 && listed < lines.length;
    onFrame.checked = appState.bom.show;
    onFrame.disabled = appState.pageFrameSize === 'none';
    onFrameLabel.title = onFrame.disabled
      ? 'Choose a page frame first, under Project info in the inspector'
      : '';
    balloons.checked = balloonsOn();
    balloons.disabled = !bomIsShown();
    balloonsLabel.title = balloons.disabled ? 'Show the list on the page frame first' : '';
    exportBtn.disabled = !rows.some((r) => r.shown);
    hoseMode.value = appState.bom.hoses;
    fillDatalist(lists.manufacturer, usedValues('manufacturer'));
    fillDatalist(lists.orderCode, usedValues('orderCode'));
    fillDatalist(lists.size, [...new Set([...usedValues('size'), ...HOSE_SIZES])]);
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

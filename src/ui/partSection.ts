import { appState } from '../app/AppState';
import {
  describeHose,
  describePart,
  editHoses,
  hoseName,
  isHose,
  isListed,
  setComponentListed,
  setHoseListed,
  usedValues,
} from '../bom/bom';
import { balloonsOn, bomIsShown, setComponentBalloon, setHoseBalloon } from '../bom/balloons';
import {
  MAX_HOSE_LENGTH,
  readHose,
  readPart,
  type HoseInfo,
  type PartTextKey,
} from '../bom/partInfo';
import type { Component, ComponentId, Connection } from '../core/types';
import { fillDatalist, HOSE_SIZES, openBomWindow } from './bomWindow';
import { el } from './floatingWindow';
import { openPartListWindow } from './partListWindow';

/** The inspector's fields for the bill of materials: the article a component or a hose is, and -
 * with nothing selected - whether the list is drawn. */

function heading(title: string, listed: boolean, onListed: (on: boolean) => void): HTMLElement {
  const box = el('input');
  box.type = 'checkbox';
  box.checked = listed;
  box.title = 'Include it in the bill of materials';
  box.addEventListener('change', () => onListed(box.checked));
  return el(
    'label',
    'inspectorSectionHeading inspectorHeadingWithToggle',
    el('span', '', title),
    el('span', 'inspectorHeadingToggle', box, ' In the list'),
  );
}

function field(
  label: string,
  value: string,
  commit: (value: string) => void,
  options: { placeholder?: string; suggestions?: string[] } = {},
): HTMLElement {
  const input = el('input', 'inspectorCustomNameInput');
  input.type = 'text';
  input.value = value;
  input.placeholder = options.placeholder ?? '';
  input.addEventListener('change', () => {
    input.value = input.value.trim();
    commit(input.value);
  });
  const row = el('label', 'inspectorRow', el('span', '', label), input);
  if (options.suggestions?.length) {
    const list = el('datalist');
    list.id = `part-${label.toLowerCase().replace(/\W+/g, '-')}`;
    fillDatalist(list, options.suggestions);
    input.setAttribute('list', list.id);
    row.append(list);
  }
  return row;
}

function articleFields(part: HoseInfo | undefined, commit: (change: HoseInfo) => void): Node[] {
  const edit = (key: PartTextKey) => (value: string) => commit({ [key]: value });
  return [
    field('Manufacturer', part?.manufacturer ?? '', edit('manufacturer'), {
      suggestions: usedValues('manufacturer'),
    }),
    field('Order code', part?.orderCode ?? '', edit('orderCode'), {
      suggestions: usedValues('orderCode'),
    }),
    field('Note', part?.note ?? '', edit('note')),
  ];
}

export function renderPartSection(
  container: HTMLElement,
  comp: Component,
  markDirty: () => void,
): void {
  const commit = (change: HoseInfo): void => {
    comp.part = readPart({ ...comp.part, ...change });
    markDirty();
  };
  const auto = describePart(comp);
  const description = field(
    'Description',
    comp.part?.description ?? '',
    (value) => commit({ description: value === auto ? '' : value }),
    { placeholder: auto },
  );
  description.title = auto;
  container.append(
    heading('Part', isListed(comp), (on) => {
      setComponentListed(comp, on);
      markDirty();
    }),
    ...articleFields(comp.part, commit),
    description,
    chooseButton(comp.id),
    ...balloonField(comp.part?.balloon ?? true, (on) => {
      setComponentBalloon(comp, on);
      markDirty();
    }),
  );
}

export function renderHoseSection(
  container: HTMLElement,
  conn: Connection,
  markDirty: () => void,
): void {
  const commit = (change: HoseInfo): void => {
    conn.hose = readHose({ ...conn.hose, ...change });
    markDirty();
  };
  const length = el('input');
  length.type = 'number';
  length.min = '0';
  length.max = String(MAX_HOSE_LENGTH);
  length.step = '0.1';
  length.value = conn.hose?.length === undefined ? '' : String(conn.hose.length);
  length.addEventListener('change', () => {
    commit({ length: length.value === '' ? undefined : Number(length.value) });
    // As kept: nothing below zero, no more than the most.
    length.value = conn.hose?.length === undefined ? '' : String(conn.hose.length);
  });

  const spread = el('button', 'btn inspectorActionBtn', 'Use for hoses without a size');
  spread.type = 'button';
  spread.title = 'Gives its size, manufacturer and order code to every hose that has no size yet';
  spread.addEventListener('click', () => {
    const { size, manufacturer, orderCode } = conn.hose ?? {};
    const others = appState.connections.filter((c) => isHose(c) && !c.hose?.size);
    if (!size || others.length === 0) return;
    for (const c of others) c.hose = readHose({ ...c.hose, manufacturer, orderCode });
    editHoses(others, { size });
  });

  container.append(
    heading('Hose', !conn.hose?.hidden, (on) => {
      setHoseListed(conn, on);
      markDirty();
    }),
    el('p', 'inspectorHint', hoseName(conn)),
    field('Size (mm)', conn.hose?.size ?? '', (size) => commit({ size }), {
      placeholder: '6/4',
      suggestions: [...new Set([...usedValues('size'), ...HOSE_SIZES])],
    }),
    el('label', 'inspectorRow', el('span', '', 'Length (m)'), length),
    ...articleFields(conn.hose, commit),
    field('Description', conn.hose?.description ?? '', (description) => commit({ description }), {
      placeholder: describeHose(conn.hose),
    }),
    chooseButton(conn.id),
    ...balloonField(conn.hose?.balloon ?? false, (on) => {
      setHoseBalloon(conn, on);
      markDirty();
    }),
    spread,
  );
  const open = el('button', 'btn inspectorActionBtn', 'Bill of materials…');
  open.type = 'button';
  open.addEventListener('click', openBomWindow);
  container.append(open);
}

function chooseButton(id: ComponentId): HTMLElement {
  const btn = el('button', 'btn inspectorActionBtn', 'Choose from parts lists…');
  btn.type = 'button';
  btn.addEventListener('click', () => openPartListWindow({ ids: [id] }));
  return btn;
}

/** Its own balloon, while the diagram shows them. */
function balloonField(on: boolean, commit: (on: boolean) => void): Node[] {
  if (!balloonsOn()) return [];
  const box = el('input');
  box.type = 'checkbox';
  box.checked = on;
  box.addEventListener('change', () => commit(box.checked));
  return [el('label', 'inspectorRow', el('span', '', 'Balloon'), box)];
}

/** Under Project info: whether the page frame shows the list, and the way into it. */
export function renderBomSettings(container: HTMLElement): void {
  const framed = appState.pageFrameSize !== 'none';
  const show = el('input');
  show.type = 'checkbox';
  show.checked = bomIsShown();
  show.disabled = !framed;
  show.addEventListener('change', () => {
    appState.bom.show = show.checked;
    appState.markDirty();
  });
  const showRow = el('label', 'inspectorRow', el('span', '', 'Show bill of materials'), show);
  showRow.title = framed ? '' : 'Choose a page frame first';
  showRow.classList.toggle('inspectorRowOff', show.disabled);
  container.append(showRow);
  if (bomIsShown()) {
    container.append(
      el(
        'p',
        'inspectorHint',
        'Drag the table to move it, and its sides or the lines between its columns to change widths.',
      ),
    );
  }
  const balloons = el('input');
  balloons.type = 'checkbox';
  balloons.checked = balloonsOn();
  // They are the list's numbers.
  balloons.disabled = !bomIsShown();
  balloons.addEventListener('change', () => {
    appState.bom.balloons = balloons.checked;
    appState.markDirty();
  });
  const balloonsRow = el('label', 'inspectorRow', el('span', '', 'Show balloons'), balloons);
  balloonsRow.title = balloons.disabled ? 'Show the bill of materials first' : '';
  balloonsRow.classList.toggle('inspectorRowOff', balloons.disabled);
  container.append(balloonsRow);

  const open = el('button', 'btn inspectorActionBtn', 'Bill of materials…');
  open.type = 'button';
  open.addEventListener('click', openBomWindow);
  container.append(open);
}

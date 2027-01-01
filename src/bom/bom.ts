import { appState } from '../app/AppState';
import { CYLINDER_DOUBLE_TYPE } from '../components/cylinderDouble';
import { CYLINDER_SINGLE_TYPE } from '../components/cylinderSingle';
import {
  ELEC_COIL_TYPE,
  ELEC_RAIL_PLUS_TYPE,
  ELEC_RAIL_ZERO_TYPE,
  ELEC_SOLENOID_TYPE,
} from '../components/electrical';
import { JUNCTION_TYPE } from '../components/junction';
import { PICTURE_TYPE } from '../components/picture';
import { ComponentCategory, componentRegistry } from '../components/registry';
import { TEXT_ANNOTATION_TYPE } from '../components/textAnnotation';
import type { Component, ComponentId, Connection, ConnectionEndpoint } from '../core/types';
import {
  readHose,
  readPart,
  type HoseInfo,
  type OwnRow,
  type PartInfo,
  type PartTextKey,
} from './partInfo';

/** What a row of the list stands for - and so what an edit of the row changes. */
export type BomSource =
  | { kind: 'components'; items: Component[] }
  | { kind: 'hoses'; items: Connection[] }
  | { kind: 'silencers'; items: Component[] }
  | { kind: 'own'; row: OwnRow };

export interface BomRow {
  /** Its number in the list; null for a row that isn't shown. */
  pos: number | null;
  /** As written in the list: a count, or a length such as "2.4 m". */
  qty: string;
  /** The same as a number: pieces, or metres where `unit` is 'm'. */
  amount: number;
  unit: 'pcs' | 'm';
  description: string;
  /** The description when none is filled in. */
  defaultDescription: string;
  manufacturer: string;
  orderCode: string;
  note: string;
  shown: boolean;
  source: BomSource;
}

/** In no list: nothing one could order. */
const NO_PART = new Set([TEXT_ANNOTATION_TYPE, PICTURE_TYPE]);

export const hasPart = (comp: Component): boolean => !NO_PART.has(comp.type);

/** Listed only if asked for: the supplies, and the tees, which many drawings don't count. */
const HIDDEN_BY_DEFAULT = new Set([
  'source',
  JUNCTION_TYPE,
  ELEC_RAIL_PLUS_TYPE,
  ELEC_RAIL_ZERO_TYPE,
  // The coil is part of its valve.
  ELEC_SOLENOID_TYPE,
]);

const CONTACTS = new Set(['elecContact', 'elecContactNc', 'elecChangeover']);

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** A contact of a relay that is in the diagram is part of that relay. */
function belongsToRelay(comp: Component): boolean {
  if (!CONTACTS.has(comp.type)) return false;
  const key = text(comp.snapshot().key).toUpperCase();
  return (
    key !== '' &&
    appState.components.some(
      (c) => c.type === ELEC_COIL_TYPE && text(c.snapshot().key).toUpperCase() === key,
    )
  );
}

export function isListed(comp: Component): boolean {
  if (!hasPart(comp)) return false;
  return !(comp.part?.hidden ?? (HIDDEN_BY_DEFAULT.has(comp.type) || belongsToRelay(comp)));
}

const ENDS: Record<string, string> = {
  air: 'air pilot',
  button: 'push button',
  roller: 'roller',
  solenoid: 'solenoid',
  spring: 'spring',
};
const CENTRES: Record<string, string> = {
  closed: 'closed centre',
  exhaust: 'exhausted centre',
  pressure: 'pressurized centre',
};
/** The valves whose ends are fixed by their type. */
const FIXED_ENDS: Record<string, [ports: string, left: string, right: string, centre?: string]> = {
  valve52: ['5/2', 'air', 'air'],
  valve52Mono: ['5/2', 'air', 'spring'],
  valve53Mono: ['5/3', 'air', 'air', 'closed'],
  valve52Solenoid: ['5/2', 'solenoid', 'spring'],
  valve52SolenoidDouble: ['5/2', 'solenoid', 'solenoid'],
  valve53Solenoid: ['5/3', 'solenoid', 'solenoid', 'closed'],
};
const WITH_REST_POSITION = new Set(['pushButton32', 'airValve32', 'timeDelayValve']);

/** What a component is, in the words of a parts list, from its type and settings. */
export function describePart(comp: Component): string {
  const snap = comp.snapshot();
  const label = componentRegistry.get(comp.type)?.label ?? comp.type;
  if (comp.type === CYLINDER_DOUBLE_TYPE) {
    return `Cylinder ${String(snap.boreDiameter)}/${String(snap.rodDiameter)} × ${String(snap.strokeMm)}`;
  }
  if (comp.type === CYLINDER_SINGLE_TYPE) {
    return `Cylinder ${String(snap.boreDiameter)} × ${String(snap.strokeMm)}, single-acting`;
  }
  if (comp.type === JUNCTION_TYPE) return 'Tee';
  const fixed =
    comp.type === 'valve52Cfg'
      ? ['5/2', text(snap.left), text(snap.right)]
      : comp.type === 'valve53Cfg'
        ? ['5/3', text(snap.left), text(snap.right), text(snap.centre)]
        : FIXED_ENDS[comp.type];
  if (fixed) {
    const [ports, left = '', right = '', centre] = fixed;
    const [l, r] = [ENDS[left] ?? left, ENDS[right] ?? right];
    const ends = [l === r ? `${l}s` : `${l}/${r}`];
    if (centre) ends.push(CENTRES[centre] ?? centre);
    return `${ports} valve, ${ends.join(', ')}`;
  }
  if (comp.type === 'limitValve32') {
    const roller = snap.roller ? 'one-way roller' : 'roller';
    return `${label}, ${roller}, ${snap.normallyOpen ? 'NO' : 'NC'}`;
  }
  if (WITH_REST_POSITION.has(comp.type)) return `${label}, ${snap.normallyOpen ? 'NO' : 'NC'}`;
  return label;
}

/** What the component is called in the diagram, as short as it goes; '' if it has no name. */
export function diagramName(comp: Component): string {
  const snap = comp.snapshot();
  return text(snap.customName) || text(snap.letter) || text(snap.sensorKey) || text(snap.key);
}

export function isHose(conn: Connection): boolean {
  return ![conn.from, conn.to].some(
    (end) => appState.findComponent(end.id)?.ports[end.port]?.electrical,
  );
}

function endName(end: ConnectionEndpoint): string {
  const comp = appState.findComponent(end.id);
  if (!comp) return '';
  const label = componentRegistry.get(comp.type)?.label ?? '';
  const name = diagramName(comp) || label;
  return Object.keys(comp.ports).length > 1 ? `${name}:${end.port}` : name;
}

/** From where to where, e.g. "1V1:4 → A:A". */
export const hoseName = (conn: Connection): string => `${endName(conn.from)} → ${endName(conn.to)}`;

/** "6/4" and "6 x 4" are millimetres; anything with its own unit or name stands as written. */
export function describeHose(hose: HoseInfo | undefined): string {
  const size = hose?.size ?? '';
  if (!size) return 'Hose';
  return /^[\d.,]+(\s*[/x×]\s*[\d.,]+)?$/i.test(size) ? `Hose ${size} mm` : `Hose ${size}`;
}

/** Metres with what decimals are needed, at least one: "2.4 m", "0.75 m". */
export function formatLength(metres: number): string {
  const s = String(Math.round(metres * 1000) / 1000);
  return `${s.includes('.') ? s : `${s}.0`} m`;
}

/** The ports of `comp` with a silencer on them and no line in its place. */
function silencedPorts(comp: Component): number {
  return Object.entries(comp.snapshot()).filter(([key, value]) => {
    if (value !== 'muffler' || !key.startsWith('silencer')) return false;
    const port = key.slice('silencer'.length);
    return !appState.connections.some((c) =>
      [c.from, c.to].some((end) => end.id === comp.id && end.port === port),
    );
  }).length;
}

/** The order of the list: what moves, what controls it, and so on down to the supply. */
const ORDER: string[] = [
  ComponentCategory.ACTUATORS,
  ComponentCategory.DIRECTIONAL_AIR,
  ComponentCategory.DIRECTIONAL_MANUAL,
  ComponentCategory.DIRECTIONAL_SOLENOID,
  ComponentCategory.LOGIC,
  ComponentCategory.FLOW,
  ComponentCategory.ELECTRICAL,
  ComponentCategory.SOURCES,
];
function rank(comp: Component): number {
  // The configurable valves are one family, whatever library group the type is in.
  const category = comp.type.startsWith('valve5')
    ? ComponentCategory.DIRECTIONAL_AIR
    : componentRegistry.get(comp.type)?.category;
  const i = ORDER.indexOf(category ?? '');
  return i === -1 ? ORDER.length : i;
}

function rowOf(
  part: PartInfo | undefined,
  defaultDescription: string,
  [amount, unit]: [number, BomRow['unit']],
  shown: boolean,
  source: BomSource,
): BomRow {
  return {
    pos: null,
    qty: unit === 'm' ? formatLength(amount) : String(amount),
    amount,
    unit,
    description: part?.description ?? defaultDescription,
    defaultDescription,
    manufacturer: part?.manufacturer ?? '',
    orderCode: part?.orderCode ?? '',
    note: part?.note ?? '',
    shown,
    source,
  };
}

/** `items` put together by `key`, in the order they first come. */
function groupBy<T>(items: T[], key: (item: T) => unknown): T[][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = JSON.stringify(key(item));
    const group = groups.get(k);
    if (group) group.push(item);
    else groups.set(k, [item]);
  }
  return [...groups.values()];
}

const articleKey = (part: PartInfo | undefined, description: string): string[] => [
  part?.description ?? description,
  part?.manufacturer ?? '',
  part?.orderCode ?? '',
  part?.note ?? '',
];

function componentRows(): BomRow[] {
  const comps = appState.components
    .filter(hasPart)
    .map((c, i) => ({ c, i, r: rank(c) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map(({ c }) => c);
  return groupBy(comps, (c) => [isListed(c), c.type, ...articleKey(c.part, describePart(c))]).map(
    (items) => {
      const first = items[0]!;
      return rowOf(first.part, describePart(first), [items.length, 'pcs'], isListed(first), {
        kind: 'components',
        items,
      });
    },
  );
}

function silencerRows(): BomRow[] {
  const items = appState.components.filter((c) => silencedPorts(c) > 0);
  if (items.length === 0) return [];
  const count = items.reduce((n, c) => n + silencedPorts(c), 0);
  const part = appState.bom.silencer;
  return [rowOf(part, 'Silencer', [count, 'pcs'], !part?.hidden, { kind: 'silencers', items })];
}

/**
 * The hoses. Those without a length are counted, per kind - with no size either, simply as
 * "Hose". Those with a length have a row each, or per kind the total length of them.
 */
function hoseRows(): BomRow[] {
  const total = appState.bom.hoses === 'total';
  const hoses = appState.connections.filter(isHose);
  return groupBy(hoses, (c) => [
    !c.hose?.hidden,
    ...articleKey(c.hose, describeHose(c.hose)),
    c.hose?.length === undefined ? 'counted' : total ? 'total' : c.id,
  ]).map((items) => {
    const hose = items[0]?.hose;
    const metres = items.reduce((sum, c) => sum + (c.hose?.length ?? 0), 0);
    const qty: [number, BomRow['unit']] =
      metres > 0 ? [Math.round(metres * 1000) / 1000, 'm'] : [items.length, 'pcs'];
    return rowOf(hose, describeHose(hose), qty, !hose?.hidden, { kind: 'hoses', items });
  });
}

function ownRows(): BomRow[] {
  return appState.bom.rows.map((row) =>
    rowOf(row, '', [row.qty, 'pcs'], !row.hidden, { kind: 'own', row }),
  );
}

/** Every row of the bill of materials as the diagram is now, also those not shown in it. */
export function buildBom(): BomRow[] {
  const rows = [...componentRows(), ...silencerRows(), ...hoseRows(), ...ownRows()];
  let pos = 0;
  for (const row of rows) if (row.shown) row.pos = ++pos;
  return rows;
}

// ------------------------------------------------------------------ changing it

/** Writes `change` to everything the row stands for. */
export function editRow(row: BomRow, change: Partial<Record<PartTextKey, string>>): void {
  const { source } = row;
  // Typing the description it has anyway is no description of its own.
  const next = { ...change };
  if (next.description?.trim() === row.defaultDescription) next.description = '';
  if (source.kind === 'components') {
    for (const c of source.items) c.part = readPart({ ...c.part, ...next });
  } else if (source.kind === 'hoses') {
    for (const c of source.items) c.hose = readHose({ ...c.hose, ...next });
  } else if (source.kind === 'silencers') {
    appState.bom.silencer = readPart({ ...appState.bom.silencer, ...next });
  } else {
    replaceOwnRow(source.row, { ...source.row, ...next });
  }
  appState.markDirty();
}

export function setRowShown(row: BomRow, shown: boolean): void {
  const { source } = row;
  const hidden = !shown;
  if (source.kind === 'components') {
    for (const c of source.items) setComponentListed(c, shown);
  } else if (source.kind === 'hoses') {
    for (const c of source.items) setHoseListed(c, shown);
  } else if (source.kind === 'silencers') {
    appState.bom.silencer = readPart({
      ...appState.bom.silencer,
      hidden: hidden ? true : undefined,
    });
  } else {
    replaceOwnRow(source.row, { ...source.row, hidden: hidden ? true : undefined });
  }
  appState.markDirty();
}

/** Doesn't notify: the caller does, once. Keeps nothing for a component listed as its kind is. */
export function setComponentListed(comp: Component, listed: boolean): void {
  comp.part = readPart({ ...comp.part, hidden: undefined });
  if (isListed(comp) !== listed) comp.part = readPart({ ...comp.part, hidden: !listed });
}

export function setHoseListed(conn: Connection, listed: boolean): void {
  conn.hose = readHose({ ...conn.hose, hidden: listed ? undefined : true });
}

/** Sizes and lengths of hoses; `length` in metres, null for none. */
export function editHoses(
  hoses: Connection[],
  change: { size?: string; length?: number | null },
): void {
  for (const c of hoses) c.hose = readHose({ ...c.hose, ...change });
  appState.markDirty();
}

function replaceOwnRow(row: OwnRow, next: PartInfo & { qty: number }): void {
  const { qty } = next;
  appState.bom.rows = appState.bom.rows.map((r) => (r === row ? { ...readPart(next), qty } : r));
}

export function setOwnQty(row: OwnRow, qty: number): void {
  replaceOwnRow(row, { ...row, qty });
  appState.markDirty();
}

export function addOwnRow(part: PartInfo = {}): void {
  appState.bom.rows = [...appState.bom.rows, { ...readPart(part), qty: 1 }];
  appState.markDirty();
}

export function removeOwnRow(row: OwnRow): void {
  appState.bom.rows = appState.bom.rows.filter((r) => r !== row);
  appState.markDirty();
}

/** Where a row's parts are, for finding them from the list. */
export function rowPlaces(
  row: BomRow,
): Array<{ id: ComponentId; kind: 'component' | 'hose'; name: string }> {
  const { source } = row;
  if (source.kind === 'own') return [];
  if (source.kind === 'hoses') {
    return source.items.map((c) => ({ id: c.id, kind: 'hose', name: hoseName(c) }));
  }
  return source.items.map((c) => ({ id: c.id, kind: 'component', name: diagramName(c) }));
}

/** The manufacturers, sizes and so on already in use, to choose from while typing. */
export function usedValues(key: 'manufacturer' | 'orderCode' | 'size'): string[] {
  const values = new Set<string>();
  const add = (part: HoseInfo | undefined): void => {
    const v = part?.[key];
    if (v) values.add(v);
  };
  for (const c of appState.components) add(c.part);
  for (const c of appState.connections) add(c.hose);
  for (const r of appState.bom.rows) add(r);
  add(appState.bom.silencer);
  return [...values].sort((a, b) => a.localeCompare(b));
}

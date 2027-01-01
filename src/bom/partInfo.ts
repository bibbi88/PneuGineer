import type { Component, Connection } from '../core/types';
import { restoreFlowRating, snapshotWithFlowRating } from '../sim/flowRatings';

/** What the bill of materials says about one article, where the user has filled it in. Nothing
 * of it affects the drawing or the simulation. */
export interface PartInfo {
  /** Instead of the description worked out from the component. */
  description?: string;
  manufacturer?: string;
  orderCode?: string;
  note?: string;
  /** Left out of the list, or (false) listed although its kind isn't by default. */
  hidden?: boolean;
  /** Whether it has a balloon, where that isn't as its kind has it (bom/balloons.ts). */
  balloon?: boolean;
  /** Where its balloon has been put, from the part's own place, world px. */
  balloonAt?: [number, number];
}

/** A hose: the article a pneumatic line is. */
export interface HoseInfo extends PartInfo {
  /** As written on the hose, e.g. "6/4" (outer/inner diameter, mm). */
  size?: string;
  /** In metres. */
  length?: number;
}

/** A row of the user's own, for what isn't in the diagram: fittings, brackets... */
export interface OwnRow extends PartInfo {
  qty: number;
}

/** Where the list has been put on the sheet: how far its corner is from the sheet's same corner,
 * world px - so it stays by that corner when the list grows or the sheet changes size. */
export interface BomPlace {
  top: boolean;
  left: boolean;
  dx: number;
  dy: number;
}

export interface BomSettings {
  /** Drawn on the page frame, above the title block. */
  show: boolean;
  /** Its place and width there, where they aren't worked out. */
  place?: BomPlace;
  width?: number;
  /** The rows' numbers drawn in the diagram, as balloons. */
  balloons?: boolean;
  /** Hoses with a length: each on its own row, or the total length per kind. */
  hoses: 'each' | 'total';
  /** The silencers on the valves' ports, which are no components of their own. */
  silencer?: PartInfo;
  rows: OwnRow[];
}

export const PART_TEXT_KEYS = ['description', 'manufacturer', 'orderCode', 'note'] as const;
export type PartTextKey = (typeof PART_TEXT_KEYS)[number];

export const MAX_HOSE_LENGTH = 1000;
const MAX_TEXT = 200;
const MAX_QTY = 99_999;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const cleanText = (v: unknown): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT) : '';

/** Only what is filled in, so that an untouched component has nothing extra in its file. */
function readPartFields(raw: Record<string, unknown>): PartInfo {
  const part: PartInfo = {};
  for (const key of PART_TEXT_KEYS) {
    const text = cleanText(raw[key]);
    if (text) part[key] = text;
  }
  if (typeof raw.hidden === 'boolean') part.hidden = raw.hidden;
  if (typeof raw.balloon === 'boolean') part.balloon = raw.balloon;
  const at: unknown[] = Array.isArray(raw.balloonAt) ? raw.balloonAt : [];
  const [dx, dy] = at;
  if (typeof dx === 'number' && typeof dy === 'number' && Number.isFinite(dx + dy)) {
    part.balloonAt = [dx, dy];
  }
  return part;
}

const orNothing = <T extends object>(v: T): T | undefined =>
  Object.keys(v).length > 0 ? v : undefined;

export function readPart(raw: unknown): PartInfo | undefined {
  return isObject(raw) ? orNothing(readPartFields(raw)) : undefined;
}

export function readHose(raw: unknown): HoseInfo | undefined {
  if (!isObject(raw)) return undefined;
  const hose: HoseInfo = readPartFields(raw);
  const size = cleanText(raw.size);
  if (size) hose.size = size;
  const length = Number(raw.length);
  // To the millimetre.
  const rounded = Math.round(length * 1000) / 1000;
  if (rounded > 0) hose.length = Math.min(MAX_HOSE_LENGTH, rounded);
  return orNothing(hose);
}

export function emptyBom(): BomSettings {
  return { show: false, hoses: 'each', rows: [] };
}

export function readQty(raw: unknown): number {
  const qty = Math.round(Number(raw));
  return qty >= 1 ? Math.min(MAX_QTY, qty) : 1;
}

export function readBom(raw: unknown): BomSettings {
  const bom = emptyBom();
  if (!isObject(raw)) return bom;
  bom.show = raw.show === true;
  if (isObject(raw.place)) {
    const { top, left, dx, dy } = raw.place;
    if (typeof dx === 'number' && typeof dy === 'number' && Number.isFinite(dx + dy)) {
      bom.place = { top: top === true, left: left === true, dx, dy };
    }
  }
  if (typeof raw.width === 'number' && raw.width > 0 && Number.isFinite(raw.width)) {
    bom.width = raw.width;
  }
  if (raw.balloons === true) bom.balloons = true;
  if (raw.hoses === 'total') bom.hoses = 'total';
  const silencer = readPart(raw.silencer);
  if (silencer) bom.silencer = silencer;
  if (Array.isArray(raw.rows)) {
    bom.rows = raw.rows
      .filter(isObject)
      .map((row) => ({ ...readPartFields(row), qty: readQty(row.qty) }));
  }
  return bom;
}

/** For the project file: nothing at all while the list hasn't been used. */
export function savedBom(bom: BomSettings): BomSettings | undefined {
  const used =
    bom.show ||
    bom.place ||
    bom.width ||
    bom.balloons ||
    bom.hoses !== 'each' ||
    bom.silencer ||
    bom.rows.length > 0;
  return used ? structuredClone(bom) : undefined;
}

/** What saving, undo and copying keep of a component: its own snapshot, and what it carries
 * besides - its flow rating and its article. */
export function componentData(comp: Component): Record<string, unknown> {
  const data = snapshotWithFlowRating(comp);
  if (comp.part) data.part = { ...comp.part };
  return data;
}

/** The other half of `componentData`, after `comp.restore(data)`. */
export function restoreComponentData(comp: Component, data: Record<string, unknown>): void {
  restoreFlowRating(comp, data);
  comp.part = readPart(data.part);
}

/** A hose cut in two by a part set into it: both pieces are the same article, but how long each
 * became isn't known. */
export function inheritHose(from: Connection, ...pieces: Connection[]): void {
  if (!from.hose) return;
  for (const piece of pieces)
    piece.hose = readHose({ ...from.hose, length: undefined, balloonAt: undefined });
}

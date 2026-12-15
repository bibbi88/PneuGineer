/**
 * PneuGineer Lab (prototype): the circuit built from real lab parts on a slotted training plate
 * (src/lab/pneugineer-lab-proto.html, shown by ui/labView.ts). It has no electrical parts yet, so a
 * circuit with any is kept out of it - checked here, and again by the Lab itself.
 */
import type { ProjectFileV1 } from '../persistence/schema';
import { ComponentCategory, componentRegistry } from '../components/registry';

const ELECTRICAL_CATEGORIES: ReadonlySet<string> = new Set([
  ComponentCategory.ELECTRICAL,
  ComponentCategory.DIRECTIONAL_SOLENOID,
]);

/** Valves whose actuation is chosen per end: electrical when either end is a solenoid. */
const CONFIGURABLE_VALVES: ReadonlySet<string> = new Set(['valve52Cfg', 'valve53Cfg']);

/** Whether one component makes a circuit electro-pneumatic. */
export function isElectricalComponent(type: string, data: Record<string, unknown> = {}): boolean {
  const category = componentRegistry.get(type)?.category;
  if (category && ELECTRICAL_CATEGORIES.has(category)) return true;
  return CONFIGURABLE_VALVES.has(type) && (data.left === 'solenoid' || data.right === 'solenoid');
}

/** The electrical parts in a circuit, by name (each kind once) - empty when the Lab can take it. */
export function electricalParts(file: Pick<ProjectFileV1, 'comps'>): string[] {
  const names = new Set<string>();
  for (const c of file.comps) {
    if (isElectricalComponent(c.type, c.data ?? {}))
      names.add(componentRegistry.get(c.type)?.label ?? c.type);
  }
  return [...names];
}

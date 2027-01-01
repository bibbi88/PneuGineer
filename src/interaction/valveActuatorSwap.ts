import type { ComponentFactoryContext } from '../components/registry';
import type { ViewportAdapter } from '../ui/viewport';
import type { Component } from '../core/types';
import { appState } from '../app/AppState';
import { spawnComponent } from './spawn';
import {
  createConnection,
  redrawConnection,
  removeComponentAndConnections,
} from '../wires/connection';
import { selectOnly } from './selection';
import { ELEC_COIL_TYPE, ELEC_SOLENOID_TYPE } from '../components/electrical';
import { AND_VALVE_TYPE } from '../components/andValve';
import { OR_VALVE_TYPE } from '../components/orValve';
import { hitBoundsOf } from '../components/shared/svgHelpers';
import { getComponentRotation, setComponentRotation } from './componentContextMenu';

let ctxRef: ComponentFactoryContext | null = null;
let viewportRef: ViewportAdapter | null = null;

export function initValveActuatorSwap(
  ctx: ComponentFactoryContext,
  viewport: ViewportAdapter,
): void {
  ctxRef = ctx;
  viewportRef = viewport;
}

/**
 * Replaces `comp` with a fresh component of `newType` at the same position, reconnecting every
 * wire that touched it. Used to "convert" between component types that differ enough in behavior
 * and artwork to stay separate types rather than one togglable mode, but share enough port keys
 * for most wires to carry over: a 3/2 valve between push-button, limit-switch and air-piloted
 * actuation (all three from `buildSlidingValve32Body`, sharing '1'/'2'/'3' - the air-piloted
 * variant's extra pilot port, '14', isn't on the other two), and a 5/2 valve between bistable
 * (valve52.ts) and monostable/spring-return (valve52Mono.ts) - they share '1' through '5' and
 * '14', but only the bistable one has a second pilot port, '12'. Either way, a wire on a port
 * that doesn't exist on the new component is dropped rather than reconnected somewhere invalid,
 * instead of silently becoming an invisible, un-removable connection with nowhere to land.
 */
export function swapComponentType(comp: Component, newType: string): Component | null {
  if (!ctxRef || !viewportRef) return null;
  const { x, y } = comp;
  // Contact <-> push button keeps its NO/NC choice, relay coil <-> solenoid keeps its name;
  // other swaps have no such fields.
  const { normallyClosed, key, showName, customName } = comp.snapshot() as Record<string, unknown>;
  const rotation = getComponentRotation(comp);
  const keepsKey =
    (comp.type === ELEC_COIL_TYPE || comp.type === ELEC_SOLENOID_TYPE) &&
    (newType === ELEC_COIL_TYPE || newType === ELEC_SOLENOID_TYPE);

  const related = appState.connections
    .filter((c) => c.from.id === comp.id || c.to.id === comp.id)
    .map((c) => ({
      from: c.from,
      to: c.to,
      guides: c.guides.map((g) => ({ ...g })),
      stubStartLen: c.stubStartLen,
      stubEndLen: c.stubEndLen,
      hose: c.hose,
    }));

  let next: Component | null = null;
  appState.runSuppressed(() => {
    removeComponentAndConnections(comp.id);
    next = spawnComponent(newType, ctxRef!, viewportRef!, x, y);
    // It takes the old one's place as it was: turned the same way, named the same.
    setComponentRotation(next, rotation);
    next.part = comp.part;
    if (showName !== undefined) next.restore({ ...next.snapshot(), showName, customName });
    if (normallyClosed !== undefined) next.restore({ ...next.snapshot(), normallyClosed });
    if (keepsKey && typeof key === 'string') next.restore({ ...next.snapshot(), key });

    for (const saved of related) {
      const fromMoved = saved.from.id === comp.id;
      const toMoved = saved.to.id === comp.id;
      // Only the end(s) that were actually on `comp` need to exist on `next` - the other end
      // belongs to some unrelated component (e.g. a source's own 'OUT' port) that the swap
      // never touched, so it's never in question here.
      if (fromMoved && !next.ports[saved.from.port]) continue;
      if (toMoved && !next.ports[saved.to.port]) continue;
      const from = fromMoved ? { id: next.id, port: saved.from.port } : saved.from;
      const to = toMoved ? { id: next.id, port: saved.to.port } : saved.to;
      const conn = createConnection(from, to);
      conn.guides = saved.guides.map((g) => ({ ...g }));
      conn.stubStartLen = saved.stubStartLen;
      conn.stubEndLen = saved.stubEndLen;
      conn.hose = saved.hose;
      redrawConnection(conn);
    }

    selectOnly(next.id);
  });
  return next;
}

/** Component types that swap into one another when one is dropped from the library onto the
 * other - the same ports, so every wire carries over. */
const DROP_SWAP_FAMILIES: Array<Set<string>> = [new Set([AND_VALVE_TYPE, OR_VALVE_TYPE])];

/** The component a library drop of `type` at `world` would swap out - one of the other types in
 * its swap family whose body is under the drop point - or null. */
export function dropSwapTarget(type: string, world: { x: number; y: number }): Component | null {
  const family = DROP_SWAP_FAMILIES.find((f) => f.has(type));
  if (!family) return null;
  for (const c of appState.components) {
    if (c.type === type || !family.has(c.type)) continue;
    const b = hitBoundsOf(c.el) ?? c.getBounds();
    if (world.x >= b.x && world.x <= b.x + b.w && world.y >= b.y && world.y <= b.y + b.h) return c;
  }
  return null;
}

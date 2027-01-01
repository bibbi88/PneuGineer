import type {
  Connection,
  ConnectionEndpoint,
  ComponentId,
  PortKey,
  WireGuide,
} from '../core/types';
import type { ViewportAdapter } from '../ui/viewport';
import { appState } from '../app/AppState';
import { uid } from '../core/ids';
import { createSvgEl } from '../components/shared/svgHelpers';
import {
  computeConnectionAnchors,
  computeConnectionGeometry,
  forgetConnectionGeometry,
} from '../geometry/connectionGeometry';
import {
  completeGuides,
  distPointToSegment,
  guideCorners,
  pathFromPoints,
  polylineMidpoint,
  seedGuidesFromPoints,
  stubPoint,
  type Point,
} from '../geometry/routing';
import { snap } from '../core/grid';
import { WIRE_STUB } from '../sim/constants';
import { selectConnection } from '../interaction/selection';
import { showContextMenu } from '../interaction/contextMenu';
import { controlLines } from './controlLines';
import { placeTapsOn } from './taps';

let connLayerEl: SVGSVGElement | null = null;
let viewportRef: ViewportAdapter | null = null;
let workspaceRef: HTMLElement | null = null;

/**
 * Set by interaction/wireSplitting.ts (dependency-injected to avoid a connection<->linking
 * import cycle): returning true means the click was consumed (e.g. split into a junction).
 */
let wireClickInterceptor: ((conn: Connection, clientX: number, clientY: number) => boolean) | null =
  null;

export function setWireClickInterceptor(
  fn: (conn: Connection, clientX: number, clientY: number) => boolean,
): void {
  wireClickInterceptor = fn;
}

/**
 * Set by interaction/handles.ts (dependency-injected, same reasoning as the click
 * interceptor above): called after every redraw so drag handles stay in sync with the wire's
 * current shape without connection.ts needing to import the handles module.
 */
let geometryChangeListener: (() => void) | null = null;
const redrawnListeners: Array<() => void> = [];

export function setGeometryChangeListener(fn: () => void): void {
  geometryChangeListener = fn;
}

/** The same for whatever else is drawn beside the wires and symbols (bom/balloons.ts). */
export function onWiresRedrawn(fn: () => void): void {
  redrawnListeners.push(fn);
}

function geometryChanged(): void {
  geometryChangeListener?.();
  for (const fn of redrawnListeners) fn();
}

export function initWires(
  connLayer: SVGSVGElement,
  viewport: ViewportAdapter,
  workspaceEl: HTMLElement,
): void {
  connLayerEl = connLayer;
  viewportRef = viewport;
  workspaceRef = workspaceEl;
  portMoves?.disconnect();
  portMoves = new MutationObserver(notePortMoves);
  portMoves.observe(workspaceEl, {
    subtree: true,
    attributes: true,
    attributeFilter: ['transform', 'cx', 'cy'],
  });
  movedComponents.clear();
}

/** Watches for ports that move while the simulation runs - a valve's spool sliding its pilot
 * ports with it - so only the wires on those get redrawn (redrawMovedConnections). */
let portMoves: MutationObserver | null = null;
const movedComponents = new Set<HTMLElement>();

function notePortMoves(records: MutationRecord[]): void {
  for (const r of records) {
    const el = r.target as Element;
    // Only a move that carries ports along: a cylinder's rod sliding moves no port.
    const carriesPort = el.classList.contains('port') || el.querySelector('.port') !== null;
    if (!carriesPort) continue;
    const comp = el.closest<HTMLElement>('.comp');
    if (comp) movedComponents.add(comp);
  }
}

/** Shows/hides a port's dot depending on whether any wire currently ends there, so a connected
 * port reads as a continuous line running into the component instead of a visible stop. */
export function updatePortConnectionVisual(compId: ComponentId, port: PortKey): void {
  const comp = appState.findComponent(compId);
  const portDef = comp?.ports[port];
  if (!portDef) return;
  const connected = appState.connections.some(
    (c) =>
      (c.from.id === compId && c.from.port === port) || (c.to.id === compId && c.to.port === port),
  );
  portDef.el.classList.toggle('portConnected', connected);
}

export function createConnection(from: ConnectionEndpoint, to: ConnectionEndpoint): Connection {
  if (!connLayerEl) throw new Error('initWires() must be called before creating connections');

  const electrical =
    appState.findComponent(from.id)?.ports[from.port]?.electrical === true ||
    appState.findComponent(to.id)?.ports[to.port]?.electrical === true;
  const pathEl = createSvgEl('path', {
    class: electrical ? 'wire wireElectrical' : 'wire',
    fill: 'none',
  });
  const hitEl = createSvgEl('path', { class: 'wireHit', fill: 'none' });
  const labelEl = createSvgEl('text', { class: 'wireLabel', 'font-size': 10 });
  connLayerEl.append(pathEl, hitEl, labelEl);

  const conn: Connection = {
    id: uid(),
    from,
    to,
    guides: [],
    stubStartLen: null,
    stubEndLen: null,
    dashed: false,
    pathEl,
    hitEl,
    labelEl,
  };

  hitEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (wireClickInterceptor?.(conn, e.clientX, e.clientY)) return;
    selectConnection(conn.id);
  });
  hitEl.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    const world = viewportRef?.clientToWorld(e.clientX, e.clientY);
    if (world) addBendAtWorldPoint(conn, world);
  });
  hitEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    selectConnection(conn.id);
    const world = viewportRef?.clientToWorld(e.clientX, e.clientY);
    showContextMenu(e.clientX, e.clientY, [
      {
        label: 'Add bend here',
        onClick: () => {
          if (world) addBendAtWorldPoint(conn, world);
        },
      },
      { label: 'Clear bends (reset to auto-route)', onClick: () => resetToAutoRoute(conn.id) },
      {
        label: isDrawnDashed(conn) ? 'Solid line' : 'Dashed line',
        onClick: () => setWireDashed(conn.id, !isDrawnDashed(conn)),
      },
      { label: 'Delete wire', onClick: () => removeConnection(conn.id) },
    ]);
  });

  appState.addConnection(conn);
  redrawConnection(conn);
  drawDashes();
  updatePortConnectionVisual(from.id, from.port);
  updatePortConnectionVisual(to.id, to.port);
  return conn;
}

export function removeConnection(connId: number): void {
  const conn = appState.connections.find((c) => c.id === connId);
  if (!conn) return;
  conn.pathEl.remove();
  conn.hitEl.remove();
  conn.labelEl.remove();
  appState.removeConnection(connId);
  drawDashes();
  updatePortConnectionVisual(conn.from.id, conn.from.port);
  updatePortConnectionVisual(conn.to.id, conn.to.port);
  // The jumps other wires made over it go with it.
  drawnRoutes.delete(connId);
  forgetConnectionGeometry(connId);
  applyLineJumps();
}

/** Every wire's drawn route forgotten - the project was cleared. */
export function forgetAllDrawnRoutes(): void {
  drawnRoutes.clear();
  forgetConnectionGeometry();
}

/**
 * Deletes a component along with every wire attached to it. Deleting a component directly via
 * appState.removeComponent() alone would leave those wires dangling (never unhooked from the
 * DOM) and, more visibly, leave the *other* end's port stuck showing as "connected" (hidden
 * dot) even though its wire is now gone - so any component deletion must always go through
 * this rather than appState.removeComponent() directly.
 */
export function removeComponentAndConnections(compId: ComponentId): void {
  for (const conn of appState.connections.filter(
    (c) => c.from.id === compId || c.to.id === compId,
  )) {
    removeConnection(conn.id);
  }
  appState.removeComponent(compId);
}

const isDrawnDashed = (conn: Connection): boolean => conn.pathEl.classList.contains('dashed');

/** Dashes the wires set to be dashed, and the control lines not set to be solid - after anything
 * that changes which wires there are. */
function drawDashes(): void {
  const control = controlLines();
  for (const c of appState.connections) {
    c.pathEl.classList.toggle('dashed', !!c.dashed || (control.has(c) && !c.solid));
  }
}

export function setWireDashed(connId: number, dashed: boolean): void {
  const conn = appState.connections.find((c) => c.id === connId);
  if (!conn) return;
  const control = controlLines().has(conn);
  conn.dashed = dashed && !control;
  conn.solid = !dashed && control;
  drawDashes();
  appState.markDirty();
}

export function resetToAutoRoute(connId: number): void {
  const conn = appState.connections.find((c) => c.id === connId);
  if (!conn) return;
  conn.guides = [];
  conn.stubStartLen = null;
  conn.stubEndLen = null;
  redrawConnection(conn);
  appState.markDirty();
}

/**
 * Splits whichever segment of the wire passes nearest `worldPoint` into two, inserting a new
 * bend through that point (a perpendicular jog, the same shape a hand-drawn schematic would
 * use), while keeping every other segment untouched. Works on any wire regardless of how many
 * bends it already has - if it's still on auto-route, guides are seeded from its current shape
 * first so there's something to splice into.
 */
function addBendAtWorldPoint(conn: Connection, worldPoint: Point): void {
  if (!viewportRef || !workspaceRef) return;
  const anchors = computeConnectionAnchors(viewportRef, workspaceRef, conn);
  if (!anchors) return;
  const { fromAnchor, toAnchor } = anchors;
  const stubOut = stubPoint(fromAnchor, toAnchor.pos, conn.stubStartLen ?? WIRE_STUB);
  const stubIn = stubPoint(toAnchor, fromAnchor.pos, conn.stubEndLen ?? WIRE_STUB);

  if (conn.guides.length === 0) {
    const points = computeConnectionGeometry(viewportRef, workspaceRef, conn);
    conn.guides = seedGuidesFromPoints(points, stubOut, stubIn);
  }
  // Include the bend the renderer adds when the last guide doesn't line up with the end stub.
  conn.guides = completeGuides(
    fromAnchor,
    toAnchor,
    conn.guides,
    conn.stubStartLen,
    conn.stubEndLen,
  );

  const corners = guideCorners(fromAnchor, toAnchor, conn.guides, conn.stubStartLen);
  const allPoints: Point[] = [...corners, stubIn];

  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 0; i < allPoints.length - 1; i++) {
    const a = allPoints[i] as Point;
    const b = allPoints[i + 1] as Point;
    const d = distPointToSegment(worldPoint, a, b);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  if (bestIdx === -1 || bestDist > 60) return;

  const a = allPoints[bestIdx] as Point;
  const b = allPoints[bestIdx + 1] as Point;
  const horizontal = a.y === b.y;
  const newGuides: WireGuide[] = horizontal
    ? [
        { type: 'H', pos: snap(worldPoint.y) },
        { type: 'V', pos: b.x },
      ]
    : [
        { type: 'V', pos: snap(worldPoint.x) },
        { type: 'H', pos: b.y },
      ];

  conn.guides.splice(bestIdx, 0, ...newGuides);
  redrawConnection(conn);
  appState.markDirty();
}

/** Each wire's route as last drawn - what the line jumps are worked out from. */
const drawnRoutes = new Map<number, Point[]>();

/** Works out one wire's route and draws everything but its line jumps (see applyLineJumps). */
/** Writes an attribute only when it changes - the browser has less to redo. */
function setIfChanged(el: Element, name: string, value: string): void {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

function drawRoute(conn: Connection): void {
  if (!viewportRef || !workspaceRef) return;
  const points = computeConnectionGeometry(viewportRef, workspaceRef, conn);
  drawnRoutes.set(conn.id, points);
  setIfChanged(conn.hitEl, 'd', pathFromPoints(points));

  const mid = polylineMidpoint(points);
  setIfChanged(conn.labelEl, 'x', String(mid.x));
  setIfChanged(conn.labelEl, 'y', String(mid.y - 4));
}

/** Puts the junctions tapping each of `conns` back on it (wires/taps.ts), and redraws the
 * wires of any that moved. */
function followTaps(conns: Connection[]): void {
  for (const conn of conns) {
    for (const junction of placeTapsOn(conn)) {
      for (const c of appState.connections) {
        if (c.from.id === junction.id || c.to.id === junction.id) drawRoute(c);
      }
    }
  }
}

/** Radius, px, of a line jump's half-circle. */
const JUMP_R = 5;

/**
 * The path for `points`, jumping (ISO style) over every other wire's vertical run it crosses on
 * a horizontal run of its own - a small half-circle over it, so wires that merely cross read as
 * not connected. A crossing too near a bend, or too near the last jump, is drawn plain.
 */
function pathWithJumps(
  points: Point[],
  verticals: Array<{ x: number; y1: number; y2: number }>,
): string {
  if (points.length === 0) return '';
  const parts = [`M ${points[0]!.x} ${points[0]!.y}`];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    if (a.y === b.y && a.x !== b.x) {
      const dir = b.x > a.x ? 1 : -1;
      const lo = Math.min(a.x, b.x) + JUMP_R + 1;
      const hi = Math.max(a.x, b.x) - JUMP_R - 1;
      const xs = verticals
        .filter((v) => v.x > lo && v.x < hi && a.y > v.y1 + 0.5 && a.y < v.y2 - 0.5)
        .map((v) => v.x)
        .sort((p, q) => (p - q) * dir);
      let last = -Infinity;
      for (const x of xs) {
        if (Math.abs(x - last) < JUMP_R * 2 + 2) continue;
        last = x;
        parts.push(`L ${x - dir * JUMP_R} ${a.y}`);
        // Over the top whichever way the run goes.
        parts.push(`A ${JUMP_R} ${JUMP_R} 0 0 ${dir > 0 ? 1 : 0} ${x + dir * JUMP_R} ${a.y}`);
      }
    }
    parts.push(`L ${b.x} ${b.y}`);
  }
  return parts.join(' ');
}

/** Draws every wire's path, with line jumps where it crosses another (if the project has them
 * on - see AppState.lineJumps). Only rewrites a path that changed. */
function applyLineJumps(): void {
  const verticalsOf = new Map<number, Array<{ x: number; y1: number; y2: number }>>();
  for (const conn of appState.connections) {
    const route = drawnRoutes.get(conn.id) ?? [];
    const runs: Array<{ x: number; y1: number; y2: number }> = [];
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1]!;
      const b = route[i]!;
      if (a.x === b.x && a.y !== b.y)
        runs.push({ x: a.x, y1: Math.min(a.y, b.y), y2: Math.max(a.y, b.y) });
    }
    verticalsOf.set(conn.id, runs);
  }
  for (const conn of appState.connections) {
    const route = drawnRoutes.get(conn.id) ?? [];
    let d: string;
    if (appState.lineJumps) {
      const others: Array<{ x: number; y1: number; y2: number }> = [];
      for (const [id, runs] of verticalsOf) if (id !== conn.id) others.push(...runs);
      d = pathWithJumps(route, others);
    } else {
      d = pathFromPoints(route);
    }
    if (conn.pathEl.getAttribute('d') !== d) conn.pathEl.setAttribute('d', d);
  }
}

export function redrawConnection(conn: Connection): void {
  if (!viewportRef || !workspaceRef) return;
  drawRoute(conn);
  followTaps([conn]);
  applyLineJumps();
  geometryChanged();
}

/**
 * Redraws only the wires on components whose ports moved since the last call - what a running
 * simulation needs each frame, instead of every wire. Returns how many wires were redrawn.
 */
export function redrawMovedConnections(): number {
  if (!viewportRef || !workspaceRef) return 0;
  if (portMoves) notePortMoves(portMoves.takeRecords());
  if (movedComponents.size === 0) return 0;
  const moved = new Set(
    appState.components.filter((c) => movedComponents.has(c.el)).map((c) => c.id),
  );
  movedComponents.clear();
  const conns = appState.connections.filter((c) => moved.has(c.from.id) || moved.has(c.to.id));
  if (conns.length === 0) return 0;
  for (const c of conns) drawRoute(c);
  followTaps(conns);
  applyLineJumps();
  geometryChanged();
  return conns.length;
}

export function redrawAllConnections(): void {
  if (!viewportRef || !workspaceRef) return;
  for (const c of appState.connections) drawRoute(c);
  drawDashes();
  followTaps(appState.connections);
  applyLineJumps();
  geometryChanged();
}

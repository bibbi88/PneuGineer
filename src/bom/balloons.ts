import { appState } from '../app/AppState';
import { canEdit } from '../app/modes';
import { createSvgEl, hitBoundsOf } from '../components/shared/svgHelpers';
import type { Component, ComponentId, Connection } from '../core/types';
import type { WorldBounds } from '../geometry/contentBounds';
import { showContextMenu } from '../interaction/contextMenu';
import { selectConnection, selectOnly } from '../interaction/selection';
import { pathOutlines } from '../persistence/exportDxf';
import type { ViewportAdapter } from '../ui/viewport';
import { onWiresRedrawn } from '../wires/connection';
import { buildBom, type BomRow } from './bom';
import { readHose, readPart } from './partInfo';

/**
 * Balloons: the bill of materials' numbers in the diagram, each in a circle beside the part it
 * is the row of, as on an assembly drawing. Where nothing else is said they find a free place by
 * the symbol; dragged somewhere else they stay there, with a line to their part. Which parts
 * have one is set per row in the list, or for a single part. A valve whose silencers are a row of
 * their own has both numbers, side by side.
 */

const R = 11;
/** How far outside the symbol's corner the circle's centre is. */
const OUT = R + 3;
const INK = '#1a2c5b';

type Pt = { x: number; y: number };
interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
interface Entry {
  pos: number;
  silencer: boolean;
}
export type Balloon = {
  entries: Entry[];
  /** The first circle's centre, from the part's own place (`anchorOf`). */
  dx: number;
  dy: number;
} & ({ kind: 'component'; item: Component } | { kind: 'hose'; item: Connection });

// ------------------------------------------------------------- which parts have one

/** Symbols have a balloon unless it's switched off; hoses, which are many, only if switched on. */
const componentWants = (c: Component): boolean => c.part?.balloon ?? true;
const hoseWants = (c: Connection): boolean => c.hose?.balloon ?? false;
const silencersWant = (): boolean => appState.bom.silencer?.balloon ?? true;

/** Whether the row's parts have balloons; 'some' of them, or null for a row not in the diagram. */
export function rowBalloon({ source }: BomRow): boolean | 'some' | null {
  if (source.kind === 'own') return null;
  if (source.kind === 'silencers') return silencersWant();
  const wants =
    source.kind === 'hoses' ? source.items.map(hoseWants) : source.items.map(componentWants);
  return wants.every(Boolean) || (wants.some(Boolean) ? 'some' : false);
}

/** Doesn't notify: the caller does, once. */
export function setComponentBalloon(comp: Component, on: boolean): void {
  comp.part = readPart({ ...comp.part, balloon: on ? undefined : false });
}
export function setHoseBalloon(conn: Connection, on: boolean): void {
  conn.hose = readHose({ ...conn.hose, balloon: on ? true : undefined });
}

export function setRowBalloon({ source }: BomRow, on: boolean): void {
  if (source.kind === 'components') for (const c of source.items) setComponentBalloon(c, on);
  else if (source.kind === 'hoses') for (const c of source.items) setHoseBalloon(c, on);
  else if (source.kind === 'silencers') {
    appState.bom.silencer = readPart({
      ...appState.bom.silencer,
      balloon: on ? undefined : false,
    });
  }
  appState.markDirty();
}

// ------------------------------------------------------------------- where they go

const overlap = (a: Box, b: Box): boolean =>
  a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

/** The symbol's box as it stands: turned, and a valve where its boxes have slid to. */
function boxOf(comp: Component): Box {
  const b = hitBoundsOf(comp.el) ?? comp.getBounds();
  const turn = ((Number(comp.el.dataset.rot ?? '0') % 360) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const xs: number[] = [];
  const ys: number[] = [];
  for (const px of [b.x, b.x + b.w]) {
    for (const py of [b.y, b.y + b.h]) {
      const [dx, dy] = [px - comp.x, py - comp.y];
      xs.push(comp.x + dx * cos - dy * sin);
      ys.push(comp.y + dx * sin + dy * cos);
    }
  }
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

const wirePoints = (conn: Connection): Pt[] =>
  pathOutlines(conn.pathEl.getAttribute('d') ?? '').flatMap((o) => o.pts);

/** The point halfway along a line. */
function halfway(pts: Pt[]): Pt {
  const lengths = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y));
  let left = lengths.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < lengths.length; i++) {
    const len = lengths[i]!;
    if (len > 0 && left <= len) {
      const [a, b] = [pts[i]!, pts[i + 1]!];
      return { x: a.x + ((b.x - a.x) * left) / len, y: a.y + ((b.y - a.y) * left) / len };
    }
    left -= len;
  }
  return pts[0] ?? { x: 0, y: 0 };
}

const anchorOf = (b: Balloon): Pt =>
  b.kind === 'component' ? b.item : halfway(wirePoints(b.item));

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** The point of the balloon's part that is nearest to `p`. */
function nearest(b: Balloon, p: Pt): Pt {
  if (b.kind === 'component') {
    const box = boxOf(b.item);
    return { x: clamp(p.x, box.x1, box.x2), y: clamp(p.y, box.y1, box.y2) };
  }
  const pts = wirePoints(b.item);
  let best = pts[0] ?? p;
  for (let i = 1; i < pts.length; i++) {
    const [s, e] = [pts[i - 1]!, pts[i]!];
    const len2 = (e.x - s.x) ** 2 + (e.y - s.y) ** 2;
    const t = len2
      ? clamp(((p.x - s.x) * (e.x - s.x) + (p.y - s.y) * (e.y - s.y)) / len2, 0, 1)
      : 0;
    const q = { x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t };
    if (Math.hypot(p.x - q.x, p.y - q.y) < Math.hypot(p.x - best.x, p.y - best.y)) best = q;
  }
  return best;
}

/** The lines, as thin boxes: they run straight up, down and across. */
function lineBoxes(): Box[] {
  return appState.connections.flatMap((conn) => {
    const pts = wirePoints(conn);
    return pts.slice(1).map((p, i) => {
      const q = pts[i]!;
      return {
        x1: Math.min(p.x, q.x) - 2,
        y1: Math.min(p.y, q.y) - 2,
        x2: Math.max(p.x, q.x) + 2,
        y2: Math.max(p.y, q.y) + 2,
      };
    });
  });
}

/** Every balloon there is to draw, and its place: its own, or the first by its part where
 * nothing is in the way. */
export function placeBalloons(): Balloon[] {
  const ofComponent = new Map<ComponentId, Entry[]>();
  const ofHose = new Map<ComponentId, number>();
  for (const { pos, source } of buildBom()) {
    if (pos === null || source.kind === 'own') continue;
    if (source.kind === 'hoses') {
      for (const c of source.items) if (hoseWants(c)) ofHose.set(c.id, pos);
      continue;
    }
    const silencer = source.kind === 'silencers';
    for (const c of source.items) {
      if (!(silencer ? silencersWant() : componentWants(c))) continue;
      ofComponent.set(c.id, [...(ofComponent.get(c.id) ?? []), { pos, silencer }]);
    }
  }

  const boxes = new Map(appState.components.map((c) => [c.id, boxOf(c)]));
  const taken = [...boxes.values(), ...lineBoxes()];
  const around = (p: Pt, wide: number): Box => ({
    x1: p.x - R,
    y1: p.y - R,
    x2: p.x + wide + R,
    y2: p.y + R,
  });
  const all: Balloon[] = [
    ...appState.components.flatMap((item): Balloon[] => {
      const entries = ofComponent.get(item.id);
      return entries ? [{ kind: 'component', item, entries, dx: 0, dy: 0 }] : [];
    }),
    ...appState.connections.flatMap((item): Balloon[] => {
      const pos = ofHose.get(item.id);
      return pos ? [{ kind: 'hose', item, entries: [{ pos, silencer: false }], dx: 0, dy: 0 }] : [];
    }),
  ];
  const ownPlace = (b: Balloon) => (b.kind === 'component' ? b.item.part : b.item.hose)?.balloonAt;

  // Those put somewhere by hand first: the others keep clear of them.
  for (const b of all) {
    const own = ownPlace(b);
    if (!own) continue;
    [b.dx, b.dy] = own;
    const a = anchorOf(b);
    taken.push(around({ x: a.x + b.dx, y: a.y + b.dy }, (b.entries.length - 1) * 2 * R));
  }
  for (const b of all) {
    if (ownPlace(b)) continue;
    const wide = (b.entries.length - 1) * 2 * R;
    const a = anchorOf(b);
    let places: Pt[];
    if (b.kind === 'component') {
      const box = boxes.get(b.item.id)!;
      places = [box.y1 - OUT, box.y2 + OUT].flatMap((y) => [
        { x: box.x1, y },
        { x: box.x2 - wide, y },
        { x: box.x1 - OUT - wide, y },
        { x: box.x2 + OUT, y },
      ]);
    } else {
      places = [OUT + 1, OUT * 2].flatMap((d) => [
        { x: a.x + d, y: a.y },
        { x: a.x, y: a.y - d },
        { x: a.x - d, y: a.y },
        { x: a.x, y: a.y + d },
        { x: a.x + d, y: a.y - d },
        { x: a.x - d, y: a.y + d },
      ]);
    }
    const place = places.find((p) => !taken.some((t) => overlap(t, around(p, wide)))) ?? places[0]!;
    taken.push(around(place, wide));
    b.dx = place.x - a.x;
    b.dy = place.y - a.y;
  }
  return all;
}

// --------------------------------------------------------------------- drawing them

/** Draws `b` where it is now into `g`. With attributes only, so that it looks the same in an
 * exported file, which has none of the app's styles. */
function draw(b: Balloon, g: SVGGElement): void {
  const a = anchorOf(b);
  const at = { x: a.x + b.dx, y: a.y + b.dy };
  const last = { x: at.x + (b.entries.length - 1) * 2 * R, y: at.y };
  // From whichever circle is nearest to the part.
  const [from, to] = [at, last]
    .map((c) => [c, nearest(b, c)] as const)
    .sort(
      ([c, p], [d, q]) => Math.hypot(c.x - p.x, c.y - p.y) - Math.hypot(d.x - q.x, d.y - q.y),
    )[0]!;
  const far = Math.hypot(from.x - to.x, from.y - to.y);
  const parts: SVGElement[] = [];
  if (far > R + 5) {
    parts.push(
      createSvgEl('line', {
        x1: from.x + ((to.x - from.x) * R) / far,
        y1: from.y + ((to.y - from.y) * R) / far,
        x2: to.x,
        y2: to.y,
        stroke: INK,
        'stroke-width': 1,
      }),
      createSvgEl('circle', { cx: to.x, cy: to.y, r: 2.2, fill: INK }),
    );
  }
  b.entries.forEach(({ pos, silencer }, i) => {
    const cx = at.x + i * 2 * R;
    const text = createSvgEl('text', {
      x: cx,
      y: at.y + 4,
      'text-anchor': 'middle',
      'font-size': pos > 99 ? 9.5 : 11.5,
      'font-weight': 600,
      'font-family': 'Inter, Arial, Helvetica, sans-serif',
      fill: INK,
    });
    text.textContent = String(pos);
    const circle = createSvgEl('g', { class: silencer ? 'balloon balloonSilencer' : 'balloon' });
    circle.append(
      createSvgEl('circle', {
        cx,
        cy: at.y,
        r: R,
        fill: '#fff',
        stroke: INK,
        'stroke-width': 1.3,
      }),
      text,
    );
    parts.push(circle);
  });
  g.replaceChildren(...parts);
}

/** The balloons on the canvas now: an export, and every picture of a video, has the same. */
let shown: Array<{ balloon: Balloon; g: SVGGElement }> = [];

export function drawBalloons(): SVGGElement[] {
  return shown.map(({ balloon }) => {
    const g = createSvgEl('g', { class: 'balloons' });
    draw(balloon, g);
    return g;
  });
}

/** The area they take up, for an export of the whole diagram to have room for. */
export function balloonBounds(): WorldBounds | null {
  if (shown.length === 0) return null;
  const at = shown.map(({ balloon: b }) => {
    const a = anchorOf(b);
    return { x: a.x + b.dx, y: a.y + b.dy, wide: (b.entries.length - 1) * 2 * R };
  });
  return {
    minX: Math.min(...at.map((p) => p.x - R)),
    minY: Math.min(...at.map((p) => p.y - R)),
    maxX: Math.max(...at.map((p) => p.x + p.wide + R)),
    maxY: Math.max(...at.map((p) => p.y + R)),
  };
}

let layer: SVGElement | null = null;
let view: ViewportAdapter | null = null;

/** Whether the list they are the numbers of is on the page frame: without it they say nothing. */
export const bomIsShown = (): boolean => appState.pageFrameSize !== 'none' && appState.bom.show;

export const balloonsOn = (): boolean => bomIsShown() && Boolean(appState.bom.balloons);

/** Works out the balloons anew and draws them on the canvas. */
export function renderBalloons(): void {
  // Not from under the pointer that is moving one.
  if (dragging) return;
  shown = (balloonsOn() ? placeBalloons() : []).map((balloon) => {
    const g = createSvgEl('g', { class: 'balloons' });
    draw(balloon, g);
    wireUp(balloon, g);
    return { balloon, g };
  });
  layer?.replaceChildren(...shown.map((s) => s.g));
}

// --------------------------------------------------------------------- moving them

let dragging = false;

function keepPlace(b: Balloon, at: [number, number] | undefined): void {
  if (b.kind === 'component') b.item.part = readPart({ ...b.item.part, balloonAt: at });
  else b.item.hose = readHose({ ...b.item.hose, balloonAt: at });
  appState.markDirty();
}

function wireUp(b: Balloon, g: SVGGElement): void {
  g.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !view || !(e.target as Element).closest('.balloon')) return;
    e.preventDefault();
    e.stopPropagation();
    const start = view.clientToWorld(e.clientX, e.clientY);
    const [dx, dy] = [b.dx, b.dy];
    let moved = false;
    const onMove = (ev: MouseEvent): void => {
      const p = view!.clientToWorld(ev.clientX, ev.clientY);
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;
      if (!canEdit(appState.mode)) return;
      moved = true;
      dragging = true;
      b.dx = dx + p.x - start.x;
      b.dy = dy + p.y - start.y;
      draw(b, g);
    };
    const onUp = (): void => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      dragging = false;
      if (moved) keepPlace(b, [Math.round(b.dx), Math.round(b.dy)]);
      // A click is a click on the part.
      else if (b.kind === 'hose') selectConnection(b.item.id);
      else selectOnly(b.item.id);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });

  g.addEventListener('contextmenu', (e) => {
    const on = (e.target as Element).closest('.balloon');
    if (!on || !canEdit(appState.mode)) return;
    e.preventDefault();
    e.stopPropagation();
    const own = (b.kind === 'component' ? b.item.part : b.item.hose)?.balloonAt;
    const silencer = on.classList.contains('balloonSilencer');
    showContextMenu(e.clientX, e.clientY, [
      ...(own ? [{ label: 'Place automatically', onClick: () => keepPlace(b, undefined) }] : []),
      {
        label: silencer ? 'Hide the silencers’ balloons' : 'Hide balloon',
        onClick: () => {
          if (silencer) {
            appState.bom.silencer = readPart({ ...appState.bom.silencer, balloon: false });
          } else if (b.kind === 'hose') setHoseBalloon(b.item, false);
          else setComponentBalloon(b.item, false);
          appState.markDirty();
        },
      },
    ]);
  });
}

export function initBalloons(balloonLayer: SVGElement, viewport: ViewportAdapter): void {
  layer = balloonLayer;
  view = viewport;
  let settling = false;
  appState.onChange(() => {
    if (!balloonsOn() && shown.length === 0) return;
    renderBalloons();
    if (settling) return;
    // Once more when the change has settled: lines are drawn and valves slide to where they
    // stand only after it.
    settling = true;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        settling = false;
        renderBalloons();
      }),
    );
  });
  // Along with a part being dragged.
  onWiresRedrawn(() => {
    for (const { balloon, g } of shown) draw(balloon, g);
  });
}

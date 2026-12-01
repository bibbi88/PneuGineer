/**
 * The 5/2 valve in section (cutaway view, app/componentView.ts): a body with five drillings - 4
 * and 2 on top, 5, 1 and 3 underneath - into a bore, and a spool with five lands that the pilots
 * (14 on the left, 12 on the right) push one pitch to the right or left. Each space between two
 * lands joins the drillings that open into it and is tinted by their pressure; the pilot
 * chambers at the ends by the pilots'.
 *
 * Laid out in the symbol's housing coordinates (its cell is 0..cellW wide, 0..cellH high, the
 * fixed ports at x 10 / 40 / 70), so the ports and their lead lines stay where they are. The
 * spool's lands sit so that, pushed right (pilot 14), 1 joins 4 and 2 joins 3, and pushed left
 * (pilot 12), 1 joins 2 and 4 joins 5 - the valve's own passages (valve52.ts).
 */
import { createSvgEl, setAttrIfChanged } from '../shared/svgHelpers';
import {
  AIR_EMPTY,
  CHROME,
  EDGE,
  METAL,
  METAL_DARK,
  airColor,
  fill,
  placeRect,
  rect,
} from './style';

export type Valve52Port = '1' | '2' | '3' | '4' | '5';

/** Where each drilling opens into the bore, and where it leaves the body (its port). */
const OPENINGS: Array<{ port: Valve52Port; bore: number; outer: number; top: boolean }> = [
  { port: '5', bore: 10, outer: 10, top: false },
  { port: '4', bore: 25, outer: 10, top: true },
  { port: '1', bore: 40, outer: 40, top: false },
  { port: '2', bore: 55, outer: 70, top: true },
  { port: '3', bore: 70, outer: 70, top: false },
];
/** The lands' centres with the spool pushed right (pilot 14); pushed left, PITCH less. */
const LANDS_RIGHT = [2.5, 17.5, 47.5, 77.5, 92.5];
const EXHAUSTS = ['3', '5'] as const;
const PITCH = 15;
const LAND_W = 7;
const HOLE_W = 6;
const BODY_L = -30;
const BODY_R = 110;
const BORE_L = -22;
const BORE_R = 102;

export interface Valve52Cutaway {
  el: SVGGElement;
  /** The spool pushed right (1: pilot 14's side) to left (0), anything between while moving. */
  placeSpool(right: number): void;
  /** Gauge pressure, bar, at each port and pilot. */
  setAir(bar: (port: Valve52Port | '12' | '14') => number): void;
  /** Where the (sliding) pilot ports are, in these coordinates. */
  placePilots(x14: number, x12: number): void;
}

export function drawValve52Cutaway(cellH: number): Valve52Cutaway {
  const g = createSvgEl('g', { class: 'cutaway' });
  const boreT = cellH / 2 - 10;
  const boreH = 20;

  // Pilot lines from the end caps out to the pilot ports (which slide with the symbol).
  const lineAttrs = { stroke: '#111', 'stroke-width': 2 };
  const line14 = createSvgEl('line', {
    x1: BODY_L,
    y1: cellH / 2,
    x2: BODY_L,
    y2: cellH / 2,
    ...lineAttrs,
  });
  const line12 = createSvgEl('line', {
    x1: BODY_R,
    y1: cellH / 2,
    x2: BODY_R,
    y2: cellH / 2,
    ...lineAttrs,
  });
  g.append(line14, line12);

  // The body in section, then the bore cut through it.
  rect(g, BODY_L, 0, BODY_R - BODY_L, cellH, METAL, { stroke: EDGE, 'stroke-width': 1.5, rx: 3 });
  rect(g, BODY_L, 0, 8, cellH, METAL_DARK, { stroke: EDGE, 'stroke-width': 1 });
  rect(g, BODY_R - 8, 0, 8, cellH, METAL_DARK, { stroke: EDGE, 'stroke-width': 1 });
  rect(g, BORE_L, boreT, BORE_R - BORE_L, boreH, AIR_EMPTY, { stroke: EDGE, 'stroke-width': 1 });

  // The drillings: from each port at the body's edge to its opening in the bore.
  const drillings = new Map<Valve52Port, SVGPolygonElement>();
  for (const o of OPENINGS) {
    const yEdge = o.top ? 0 : cellH;
    const yBore = o.top ? boreT : boreT + boreH;
    const h = HOLE_W / 2;
    const poly = createSvgEl('polygon', {
      points: `${o.outer - h},${yEdge} ${o.outer + h},${yEdge} ${o.bore + h},${yBore} ${o.bore - h},${yBore}`,
      fill: AIR_EMPTY,
      stroke: EDGE,
      'stroke-width': 0.75,
    });
    g.appendChild(poly);
    drillings.set(o.port, poly);
  }

  // The air between the lands: one rect per space (pilot chamber, 4 spaces, pilot chamber),
  // placed and tinted as the spool moves.
  const spaces = Array.from({ length: LANDS_RIGHT.length + 1 }, () =>
    rect(g, 0, boreT + 0.5, 0, boreH - 1, AIR_EMPTY),
  );
  // The spool: a stem through all five lands.
  const stem = rect(g, 0, boreT + boreH / 2 - 3, 0, 6, CHROME, { stroke: EDGE, 'stroke-width': 1 });
  const lands = LANDS_RIGHT.map(() =>
    rect(g, 0, boreT + 0.5, LAND_W, boreH - 1, METAL_DARK, { stroke: EDGE, 'stroke-width': 1 }),
  );

  let landX = LANDS_RIGHT.slice();
  let pressures: (port: Valve52Port | '12' | '14') => number = () => 0;

  function tint(): void {
    // Each space between two lands takes the highest pressure among the ports opening into it.
    const ventingPorts = new Set<string>();
    const edges = [BORE_L, ...landX, BORE_R];
    for (let i = 0; i < spaces.length; i++) {
      const left = i === 0 ? BORE_L : landX[i - 1]! + LAND_W / 2;
      const right = i === spaces.length - 1 ? BORE_R : landX[i]! - LAND_W / 2;
      placeRect(spaces[i]!, left, right - left);
      let bar = 0;
      let venting = false;
      if (i === 0) bar = pressures('14');
      else if (i === spaces.length - 1) bar = pressures('12');
      else {
        for (const o of OPENINGS) {
          if (o.bore > edges[i]! && o.bore < edges[i + 1]!) {
            bar = Math.max(bar, pressures(o.port));
            // Joined to an exhaust: whatever pressure is here is on its way out.
            if ((EXHAUSTS as readonly string[]).includes(o.port)) venting = true;
          }
        }
      }
      fill(spaces[i]!, airColor(bar, venting));
      if (venting && i > 0 && i < spaces.length - 1) {
        for (const o of OPENINGS) {
          if (o.bore > edges[i]! && o.bore < edges[i + 1]!) ventingPorts.add(o.port);
        }
      }
    }
    for (const o of OPENINGS) {
      fill(drillings.get(o.port)!, airColor(pressures(o.port), ventingPorts.has(o.port)));
    }
  }

  return {
    el: g,
    placeSpool(right) {
      landX = LANDS_RIGHT.map((x) => x - (1 - right) * PITCH);
      landX.forEach((x, i) => placeRect(lands[i]!, x - LAND_W / 2, LAND_W));
      placeRect(stem, landX[0]!, landX[landX.length - 1]! - landX[0]!);
      tint();
    },
    setAir(bar) {
      pressures = bar;
      tint();
    },
    placePilots(x14, x12) {
      setAttrIfChanged(line14, 'x1', String(Math.min(x14, BODY_L)));
      setAttrIfChanged(line12, 'x2', String(Math.max(x12, BODY_R)));
    },
  };
}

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
  tube,
  type Tube,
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

/**
 * A 5/3 valve's spool, its five lands' centres in each position: pushed right (pilot 14: 1-4,
 * 2-3), left (pilot 12: 1-2, 4-5), and in the centre - closed (every port shut), exhaust (4-5
 * and 2-3, 1 shut) or pressure (1 to both 4 and 2, 5 and 3 shut). A land centred on a drilling
 * shuts it.
 */
export const LANDS_53 = {
  L: [2.5, 17.5, 47.5, 77.5, 92.5],
  R: [-12.5, 2.5, 32.5, 62.5, 77.5],
  closed: [-5, 10, 40, 70, 85],
  exhaust: [-12.5, -5, 40, 85, 92.5],
  pressure: [-5, 10, 70, 85, 92.5],
} as const;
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
  /** The five lands' centres, for a spool that isn't simply one of the 5/2's two positions (a
   * 5/3 valve's centre, see LANDS_53). */
  placeLands(xs: number[]): void;
  /** Where the (sliding) pilot ports are, in these coordinates (at height `y`: the 5/3's sit
   * below the middle). */
  placePilots(x14: number, x12: number, y?: number): void;
  setCentringSprings(on: boolean): void;
  /** What works each end (14 on the left, 12 on the right) and whether it's pushing now: air
   * on a pilot (the default), a solenoid, a spring, a button or a roller. */
  setEnds(left: Valve52End, right: Valve52End): void;
}

export type Valve52EndKind = 'air' | 'solenoid' | 'spring' | 'manual' | 'roller';
export interface Valve52End {
  kind: Valve52EndKind;
  on: boolean;
}

export function drawValve52Cutaway(cellH: number, portLead = 10): Valve52Cutaway {
  const g = createSvgEl('g', { class: 'cutaway' });
  const boreT = cellH / 2 - 10;
  const boreH = 20;

  // Pilot tubes from the end caps out to the pilot ports (which slide with the symbol), and a
  // short tube from each port into the body - so the lines' tubes run all the way in.
  const tube14 = tube(g, BODY_L, cellH / 2, BODY_L, cellH / 2);
  const tube12 = tube(g, BODY_R, cellH / 2, BODY_R, cellH / 2);
  const line14 = tube14.el;
  const line12 = tube12.el;
  const stubs = new Map<Valve52Port, Tube>();
  for (const o of OPENINGS) {
    stubs.set(
      o.port,
      o.top
        ? tube(g, o.outer, -portLead, o.outer, 2)
        : tube(g, o.outer, cellH - 2, o.outer, cellH + portLead),
    );
  }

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

  // The end actuators: drawn outside the end caps (a coil, a button, a roller), or a spring in
  // the end chamber. Air pilots are the pilot lines above.
  const endsG = createSvgEl('g');
  g.appendChild(endsG);
  const springL = createSvgEl('polyline', {
    points: '',
    fill: 'none',
    stroke: EDGE,
    'stroke-width': 1.25,
  });
  const springR = createSvgEl('polyline', {
    points: '',
    fill: 'none',
    stroke: EDGE,
    'stroke-width': 1.25,
  });
  g.append(springL, springR);
  let ends: [Valve52End, Valve52End] = [
    { kind: 'air', on: false },
    { kind: 'air', on: false },
  ];
  function zig(x0: number, x1: number): string {
    const n = 6;
    const pts: string[] = [];
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n;
      const y = k === 0 || k === n ? cellH / 2 : cellH / 2 + (k % 2 ? -7 : 7);
      pts.push(`${x.toFixed(1)},${y}`);
    }
    return pts.join(' ');
  }
  function drawEnds(): void {
    endsG.replaceChildren();
    const cy = cellH / 2;
    ends.forEach((end, i) => {
      const left = i === 0;
      const edge = left ? BODY_L : BODY_R;
      const out = left ? -1 : 1;
      if (end.kind === 'solenoid') {
        // The coil, lit while energized, with its plunger into the end cap.
        rect(endsG, left ? edge - 20 : edge, cy - 13, 20, 26, end.on ? '#f2c94c' : '#b7bdc6', {
          stroke: EDGE,
          'stroke-width': 1.25,
          rx: 2,
        });
        for (let k = 1; k < 5; k++) {
          const x = left ? edge - 20 + k * 4 : edge + k * 4;
          endsG.appendChild(
            createSvgEl('line', {
              x1: x,
              y1: cy - 13,
              x2: x,
              y2: cy + 13,
              stroke: EDGE,
              'stroke-width': 0.6,
            }),
          );
        }
      } else if (end.kind === 'manual') {
        rect(endsG, left ? edge - 14 : edge + 6, cy - 11, 8, 22, '#2f9e44', {
          stroke: EDGE,
          'stroke-width': 1,
          rx: 3,
        });
        rect(endsG, left ? edge - 6 : edge, cy - 2, 6, 4, CHROME, {
          stroke: EDGE,
          'stroke-width': 0.75,
        });
      } else if (end.kind === 'roller') {
        endsG.appendChild(
          createSvgEl('circle', {
            cx: edge + out * 9,
            cy,
            r: 6,
            fill: '#e5e7eb',
            stroke: EDGE,
            'stroke-width': 1.25,
          }),
        );
      }
    });
    line14.style.display = ends[0].kind === 'air' ? '' : 'none';
    line12.style.display = ends[1].kind === 'air' ? '' : 'none';
  }

  let landX = LANDS_RIGHT.slice();
  /** A 5/3 valve: a centring spring in each end chamber, whatever works the ends. */
  let centring = false;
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
      if (i === 0) bar = ends[0].kind === 'air' ? pressures('14') : 0;
      else if (i === spaces.length - 1) bar = ends[1].kind === 'air' ? pressures('12') : 0;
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
      stubs.get(o.port)!.set(pressures(o.port), ventingPorts.has(o.port));
    }
    tube14.set(ends[0].kind === 'air' ? pressures('14') : 0);
    tube12.set(ends[1].kind === 'air' ? pressures('12') : 0);
  }

  return {
    el: g,
    placeSpool(right) {
      this.placeLands(LANDS_RIGHT.map((x) => x - (1 - right) * PITCH));
    },
    placeLands(xs) {
      landX = xs.slice();
      landX.forEach((x, i) => placeRect(lands[i]!, x - LAND_W / 2, LAND_W));
      placeRect(stem, landX[0]!, landX[landX.length - 1]! - landX[0]!);
      // A return spring sits in its end chamber, between the end cap and the spool.
      const first = landX[0]! - LAND_W / 2;
      const last = landX[landX.length - 1]! + LAND_W / 2;
      setAttrIfChanged(
        springL,
        'points',
        centring || ends[0].kind === 'spring' ? zig(BORE_L, first) : '',
      );
      setAttrIfChanged(
        springR,
        'points',
        centring || ends[1].kind === 'spring' ? zig(last, BORE_R) : '',
      );
      tint();
    },
    setEnds(left, right) {
      const changed =
        left.kind !== ends[0].kind ||
        right.kind !== ends[1].kind ||
        left.on !== ends[0].on ||
        right.on !== ends[1].on;
      ends = [left, right];
      if (changed) drawEnds();
    },
    setAir(bar) {
      pressures = bar;
      tint();
    },
    placePilots(x14, x12, y = cellH / 2) {
      tube14.move(Math.min(x14, BODY_L), y, BODY_L + 2, y);
      tube12.move(BODY_R - 2, y, Math.max(x12, BODY_R), y);
    },
    setCentringSprings(on) {
      centring = on;
    },
  };
}

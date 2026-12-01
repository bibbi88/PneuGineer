/**
 * The 3/2 valves in section (cutaway view, app/componentView.ts): a body with three drillings
 * into a bore - 2 on top, 1 and 3 underneath - and a spool with three lands, pushed in from the
 * left by the valve's actuator (a push button, a roller, or air on a pilot piston) against a
 * spring on the right. Pushed in, a normally-closed valve joins 1 to 2; let go, the spring
 * pushes the spool back and 2 exhausts through 3. A normally-open one has 1 and 3 the other way
 * round. The spaces between the lands are tinted by their pressure.
 *
 * Laid out in the sliding body's own coordinates (slidingValve32.ts: 0..140 wide, 0..60 high,
 * ports 2 and 1 at x 88, 3 at x 128), so ports and lead lines stay where they are.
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

export type Valve32Port = '1' | '2' | '3';
export type Valve32Actuator = 'button' | 'roller' | 'pilot';

const BODY_L = 30;
const BODY_R = 160;
const BORE_L = 38;
const BORE_R = 152;
const LANDS_REST = [50, 85, 125];
const EXHAUSTS = ['3'] as const;
const PITCH = 20;
const LAND_W = 8;
const HOLE_W = 6;

export interface Valve32Cutaway {
  el: SVGGElement;
  /** 0 let go (spring side) to 1 pushed in. */
  placeSpool(pushed: number): void;
  setNormallyOpen(no: boolean): void;
  setAir(bar: (port: Valve32Port | 'pilot') => number): void;
  /** For an air pilot: where its port is now (it slides with the symbol). */
  placePilot(x: number): void;
}

export function drawValve32Cutaway(
  bodyH: number,
  ports: { x12: number; x3: number; lead: number },
  actuator: Valve32Actuator,
): Valve32Cutaway {
  const g = createSvgEl('g', { class: 'cutaway' });
  const midY = bodyH / 2;
  const boreT = midY - 10;
  const boreH = 20;

  // Tubes into the body: the pilot's (to its sliding port) and a short one at each port.
  const pilotTube = actuator === 'pilot' ? tube(g, BODY_L, midY, BODY_L + 2, midY) : null;
  const stubs: Record<Valve32Port, Tube> = {
    '2': tube(g, ports.x12, -ports.lead, ports.x12, 2),
    '1': tube(g, ports.x12, bodyH - 2, ports.x12, bodyH + ports.lead),
    '3': tube(g, ports.x3, bodyH - 2, ports.x3, bodyH + ports.lead),
  };

  rect(g, BODY_L, 0, BODY_R - BODY_L, bodyH, METAL, { stroke: EDGE, 'stroke-width': 1.5, rx: 3 });
  rect(g, BODY_R - 8, 0, 8, bodyH, METAL_DARK, { stroke: EDGE, 'stroke-width': 1 });
  rect(g, BORE_L, boreT, BORE_R - BORE_L, boreH, AIR_EMPTY, { stroke: EDGE, 'stroke-width': 1 });

  // The drillings; where 1 and 3 open into the bore depends on normally open or closed.
  let openings: Array<{ port: Valve32Port; bore: number; outer: number; top: boolean }> = [];
  const drillG = createSvgEl('g');
  g.appendChild(drillG);
  const drillings = new Map<Valve32Port, SVGPolygonElement>();
  function drawDrillings(no: boolean): void {
    openings = [
      { port: no ? '3' : '1', bore: 75, outer: no ? ports.x3 : ports.x12, top: false },
      { port: '2', bore: 95, outer: ports.x12, top: true },
      { port: no ? '1' : '3', bore: 115, outer: no ? ports.x12 : ports.x3, top: false },
    ];
    drillG.replaceChildren();
    drillings.clear();
    for (const o of openings) {
      const yEdge = o.top ? 0 : bodyH;
      const yBore = o.top ? boreT : boreT + boreH;
      const h = HOLE_W / 2;
      const poly = createSvgEl('polygon', {
        points: `${o.outer - h},${yEdge} ${o.outer + h},${yEdge} ${o.bore + h},${yBore} ${o.bore - h},${yBore}`,
        fill: AIR_EMPTY,
        stroke: EDGE,
        'stroke-width': 0.75,
      });
      drillG.appendChild(poly);
      drillings.set(o.port, poly);
    }
  }
  drawDrillings(false);

  const spaces = Array.from({ length: LANDS_REST.length + 1 }, () =>
    rect(g, 0, boreT + 0.5, 0, boreH - 1, AIR_EMPTY),
  );
  // The return spring, between the last land and the end cap.
  const spring = createSvgEl('polyline', {
    points: '',
    fill: 'none',
    stroke: EDGE,
    'stroke-width': 1.25,
  });
  g.appendChild(spring);
  const stem = rect(g, 0, midY - 3, 0, 6, CHROME, { stroke: EDGE, 'stroke-width': 1 });
  const lands = LANDS_REST.map(() =>
    rect(g, 0, boreT + 0.5, LAND_W, boreH - 1, METAL_DARK, { stroke: EDGE, 'stroke-width': 1 }),
  );

  // The actuator, outside the body on the left: a button head or a roller on the stem's end.
  const head =
    actuator === 'button'
      ? rect(g, 0, midY - 13, 8, 26, '#2f9e44', { stroke: EDGE, 'stroke-width': 1, rx: 3 })
      : null;
  const roller =
    actuator === 'roller'
      ? createSvgEl('circle', {
          cx: 0,
          cy: midY,
          r: 7,
          fill: '#e5e7eb',
          stroke: EDGE,
          'stroke-width': 1.25,
        })
      : null;
  if (roller) g.appendChild(roller);
  // A pilot: the left end of the bore is its piston chamber, closed by a cap.
  if (actuator === 'pilot') {
    rect(g, BODY_L, 0, 8, bodyH, METAL_DARK, { stroke: EDGE, 'stroke-width': 1 });
  }

  let landX = LANDS_REST.slice();
  let pressures: (port: Valve32Port | 'pilot') => number = () => 0;

  function tint(): void {
    const ventingPorts = new Set<string>();
    const edges = [BORE_L, ...landX, BORE_R];
    for (let i = 0; i < spaces.length; i++) {
      const left = i === 0 ? BORE_L : landX[i - 1]! + LAND_W / 2;
      const right = i === spaces.length - 1 ? BORE_R : landX[i]! - LAND_W / 2;
      placeRect(spaces[i]!, left, right - left);
      let bar = 0;
      let venting = false;
      if (i === 0) bar = actuator === 'pilot' ? pressures('pilot') : 0;
      else if (i < spaces.length - 1) {
        for (const o of openings) {
          if (o.bore > edges[i]! && o.bore < edges[i + 1]!) {
            bar = Math.max(bar, pressures(o.port));
            // Joined to an exhaust: whatever pressure is here is on its way out.
            if ((EXHAUSTS as readonly string[]).includes(o.port)) venting = true;
          }
        }
      }
      fill(spaces[i]!, airColor(bar, venting));
      if (venting && i > 0 && i < spaces.length - 1) {
        for (const o of openings) {
          if (o.bore > edges[i]! && o.bore < edges[i + 1]!) ventingPorts.add(o.port);
        }
      }
    }
    for (const o of openings) {
      fill(drillings.get(o.port)!, airColor(pressures(o.port), ventingPorts.has(o.port)));
      stubs[o.port].set(pressures(o.port), ventingPorts.has(o.port));
    }
    pilotTube?.set(pressures('pilot'));
  }

  function placeSpool(pushed: number): void {
    landX = LANDS_REST.map((x) => x + pushed * PITCH);
    landX.forEach((x, i) => placeRect(lands[i]!, x - LAND_W / 2, LAND_W));
    const last = landX[landX.length - 1]! + LAND_W / 2;
    // The stem runs out through the left end to the actuator (a pilot's piston stays inside).
    const stemL = actuator === 'pilot' ? landX[0]! : BODY_L - 14 + pushed * PITCH;
    placeRect(stem, stemL, last - stemL);
    if (head) placeRect(head, stemL - 8, 8);
    if (roller) setAttrIfChanged(roller, 'cx', (stemL - 4).toFixed(2));
    // The spring: a zigzag squeezed between the last land and the end cap.
    const n = 6;
    const span = BORE_R - last;
    const pts: string[] = [];
    for (let k = 0; k <= n; k++) {
      const x = last + (span * k) / n;
      const y = k === 0 || k === n ? midY : midY + (k % 2 ? -7 : 7);
      pts.push(`${x.toFixed(1)},${y}`);
    }
    setAttrIfChanged(spring, 'points', pts.join(' '));
    tint();
  }

  return {
    el: g,
    placeSpool,
    setNormallyOpen(no) {
      drawDrillings(no);
      tint();
    },
    setAir(bar) {
      pressures = bar;
      tint();
    },
    placePilot(x) {
      pilotTube?.move(Math.min(x, BODY_L), midY, BODY_L + 2, midY);
    },
  };
}

/**
 * The OR valve (shuttle valve) and the AND valve (two-pressure valve) in section - cutaway view,
 * app/componentView.ts. A bore from A (left) to B (right) with OUT drilled into its middle.
 *
 * OR: a ball between two seats; air at A pushes it onto B's seat (and the other way round), so
 * whichever input has air reaches OUT. AND: a shuttle with a disc at each end; air at A alone
 * pushes it right, its left disc onto A's own seat - so A is shut off, and only with air at both
 * does any reach OUT (the lower one).
 */
import { createSvgEl, setAttrIfChanged } from '../shared/svgHelpers';
import { EDGE, METAL, METAL_DARK, airColor, fill, rect, AIR_EMPTY, tube } from './style';
import { ease, type CutawayPart } from './attach';
import type { SimStepContext } from '../../core/types';

/** In the valves' housing coordinates: `hus` the symbol's box, ports A/B at its sides' middle and
 * OUT above its centre. */
export function drawShuttleCutaway(
  kind: 'or' | 'and',
  hus: { x: number; y: number; w: number; h: number },
  ports: {
    a: { cx: number; cy: number };
    b: { cx: number; cy: number };
    out: { cx: number; cy: number };
  },
): CutawayPart {
  const g = createSvgEl('g', { class: 'cutaway' });
  const midY = hus.y + hus.h / 2;
  const xMid = hus.x + hus.w / 2;
  // Tubes from the ports into the body.
  const tubeA = tube(g, ports.a.cx, ports.a.cy, hus.x + 2, midY);
  const tubeB = tube(g, hus.x + hus.w - 2, midY, ports.b.cx, ports.b.cy);
  const tubeOut = tube(g, ports.out.cx, ports.out.cy, ports.out.cx, hus.y + 2);
  rect(g, hus.x, hus.y, hus.w, hus.h, METAL, { stroke: EDGE, 'stroke-width': 1.5, rx: 3 });

  const boreT = midY - 8;
  const boreH = 16;
  // Where the seats are: OR near the ends, AND either side of OUT.
  const seatL = kind === 'or' ? hus.x + 16 : xMid - 15;
  const seatR = kind === 'or' ? hus.x + hus.w - 16 : xMid + 15;
  const chamberA = rect(g, hus.x, boreT, seatL - hus.x, boreH, AIR_EMPTY);
  const middle = rect(g, seatL, boreT, seatR - seatL, boreH, AIR_EMPTY);
  const chamberB = rect(g, seatR, boreT, hus.x + hus.w - seatR, boreH, AIR_EMPTY);
  const outDrill = rect(g, ports.out.cx - 3, hus.y, 6, boreT - hus.y, AIR_EMPTY, {
    stroke: EDGE,
    'stroke-width': 0.75,
  });
  rect(g, hus.x, boreT, hus.w, boreH, 'none', { stroke: EDGE, 'stroke-width': 1 });
  // The seats: the bore narrows to a ring.
  for (const x of [seatL, seatR]) {
    rect(g, x - 1.5, boreT, 3, 4, METAL_DARK);
    rect(g, x - 1.5, boreT + boreH - 4, 3, 4, METAL_DARK);
  }

  const R = 7;
  const ball =
    kind === 'or'
      ? createSvgEl('circle', {
          cx: 0,
          cy: midY,
          r: R,
          fill: '#cfd5dc',
          stroke: EDGE,
          'stroke-width': 1.25,
        })
      : null;
  const DISC = 5;
  const SHIFT = 15;
  const shuttle = kind === 'and' ? createSvgEl('g') : null;
  const stem = shuttle
    ? rect(shuttle, 0, midY - 2, 0, 4, '#c3c9d1', { stroke: EDGE, 'stroke-width': 0.75 })
    : null;
  const discL = shuttle
    ? rect(shuttle, 0, boreT + 1, DISC, boreH - 2, METAL_DARK, { stroke: EDGE, 'stroke-width': 1 })
    : null;
  const discR = shuttle
    ? rect(shuttle, 0, boreT + 1, DISC, boreH - 2, METAL_DARK, { stroke: EDGE, 'stroke-width': 1 })
    : null;
  if (ball) g.appendChild(ball);
  if (shuttle) g.appendChild(shuttle);

  /** Where the ball or shuttle is: 0 left (A's side shut for OR, B's for AND), 1 right. */
  let pos = 0;
  function place(): void {
    if (ball) {
      // Left: on A's seat. Right: on B's seat.
      const x = seatL + R - 1 + pos * (seatR - seatL - 2 * R + 2);
      setAttrIfChanged(ball, 'cx', x.toFixed(2));
    }
    if (stem && discL && discR) {
      // Right: the left disc on A's seat (from A's side); left: the right disc on B's seat.
      const leftDiscX = seatL - DISC - (1 - pos) * SHIFT;
      const rightDiscX = leftDiscX + (seatR - seatL) + SHIFT + DISC;
      setAttrIfChanged(discL, 'x', leftDiscX.toFixed(2));
      setAttrIfChanged(discR, 'x', rightDiscX.toFixed(2));
      setAttrIfChanged(stem, 'x', (leftDiscX + DISC).toFixed(2));
      setAttrIfChanged(stem, 'width', (rightDiscX - leftDiscX - DISC).toFixed(2));
    }
  }
  place();

  return {
    el: g,
    update(dt: number, ctx: SimStepContext | null) {
      const pA = ctx?.pressureAt('A') ?? 0;
      const pB = ctx?.pressureAt('B') ?? 0;
      const pOut = ctx?.pressureAt('OUT') ?? 0;
      // Pushed away from the higher pressure; left where it is when they're even.
      const target = pA > pB + 0.05 ? 1 : pB > pA + 0.05 ? 0 : pos;
      pos = ctx ? ease(pos, target, dt, 12) : pos;
      place();
      tubeA.set(pA);
      tubeB.set(pB);
      tubeOut.set(pOut);
      fill(chamberA, airColor(pA));
      fill(chamberB, airColor(pB));
      fill(middle, airColor(pOut));
      fill(outDrill, airColor(pOut));
    },
  };
}

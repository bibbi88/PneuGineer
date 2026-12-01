/**
 * The quick-exhaust valve in section (cutaway view, app/componentView.ts): air from 1 (left)
 * pushes the disc onto the exhaust seat and flows past it up to 2; when 1 is let go, the air
 * coming back from 2 pushes the disc onto 1's seat instead and goes straight out through 3 (the
 * large exhaust on the right) - right at the cylinder, rather than back through the line.
 */
import { createSvgEl, setAttrIfChanged } from '../shared/svgHelpers';
import { AIR_EMPTY, EDGE, METAL, METAL_DARK, airColor, fill, rect, tube } from './style';
import { ease, type CutawayPart } from './attach';
import type { SimStepContext } from '../../core/types';

export function drawQevCutaway(o: {
  housingX: number;
  housingW: number;
  cy: number;
  p1: { cx: number; cy: number };
  p2: { cx: number; cy: number };
  p3: { cx: number; cy: number };
}): CutawayPart {
  const g = createSvgEl('g', { class: 'cutaway' });
  const top = o.cy - 20;
  const h = 40;
  const right = o.housingX + o.housingW;
  // Tubes from the ports into the body (3 is the exhaust, out to the silencer).
  const tube1 = tube(g, o.p1.cx, o.p1.cy, o.housingX + 2, o.cy);
  const tube2 = tube(g, o.p2.cx, o.p2.cy, o.p2.cx, top + 2);
  const tube3 = tube(g, right - 2, o.cy, o.p3.cx, o.p3.cy);
  rect(g, o.housingX, top, o.housingW, h, METAL, { stroke: EDGE, 'stroke-width': 1.5, rx: 3 });

  const seatL = o.housingX + 16;
  const seatR = right - 12;
  const boreT = o.cy - 9;
  const in1 = rect(g, o.housingX, o.cy - 4, seatL - o.housingX, 8, AIR_EMPTY);
  const chamber = rect(g, seatL, boreT, seatR - seatL, 18, AIR_EMPTY);
  const out3 = rect(g, seatR, o.cy - 6, right - seatR, 12, AIR_EMPTY);
  const drill2 = rect(g, o.p2.cx - 3, top, 6, boreT - top, AIR_EMPTY, {
    stroke: EDGE,
    'stroke-width': 0.75,
  });
  for (const x of [seatL, seatR]) {
    rect(g, x - 1.5, boreT, 3, 5, METAL_DARK);
    rect(g, x - 1.5, boreT + 13, 3, 5, METAL_DARK);
  }
  // The disc: a flexible lip seal, drawn as a thick rounded bar across the bore.
  const disc = rect(g, 0, boreT + 1, 5, 16, '#2b2f36', { rx: 2 });

  let pos = 0; // 0 on 1's seat (exhausting), 1 on the exhaust seat (filling)
  function place(): void {
    const x = seatL + 1.5 + pos * (seatR - seatL - 8);
    setAttrIfChanged(disc, 'x', x.toFixed(2));
  }
  place();

  return {
    el: g,
    update(dt: number, ctx: SimStepContext | null) {
      const p1 = ctx?.pressureAt('1') ?? 0;
      const p2 = ctx?.pressureAt('2') ?? 0;
      const target = p1 > 0.05 && p1 >= p2 - 0.05 ? 1 : p2 > p1 + 0.05 ? 0 : pos;
      pos = ctx ? ease(pos, target, dt, 15) : 0;
      place();
      const exhausting = pos < 0.5 && p2 > 0.05;
      tube1.set(p1);
      tube2.set(p2, exhausting);
      tube3.set(exhausting ? p2 : 0, exhausting);
      fill(in1, airColor(p1));
      fill(chamber, airColor(p2, exhausting));
      fill(drill2, airColor(p2, exhausting));
      fill(out3, airColor(exhausting ? p2 : 0, exhausting));
    },
  };
}

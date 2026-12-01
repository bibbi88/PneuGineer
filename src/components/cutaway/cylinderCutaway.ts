/**
 * The double-acting cylinder in section (cutaway view, app/componentView.ts), drawn in the
 * symbol's own box so its ports and sensors stay where they are: the barrel and end caps cut
 * open, the piston with its seals, the rod through the gland, and each chamber tinted by its
 * pressure. Ports A and B reach their chambers through drillings in the barrel wall.
 */
import { createSvgEl } from '../shared/svgHelpers';
import {
  AIR_EMPTY,
  CHROME,
  EDGE,
  METAL,
  METAL_DARK,
  SEAL,
  airColor,
  fill,
  placeRect,
  rect,
} from './style';

export interface CylinderCutaway {
  el: SVGGElement;
  /** Piston at `px` (the symbol's piston x) and the rod tip at `tipX`. */
  place(px: number, tipX: number): void;
  /** Gauge pressure, bar, in chambers A and B. */
  setAir(pA: number, pB: number): void;
}

const WALL = 5;
const CAP_L = 6;
const CAP_R = 10;
const PISTON_W = 9;
const ROD_H = 10;

export function drawCylinderCutaway(
  w: number,
  h: number,
  ports: { a: number; b: number },
  rodTip: { w: number; h: number },
): CylinderCutaway {
  const g = createSvgEl('g', { class: 'cutaway' });
  const midY = h / 2;

  // The chambers first (the metal is drawn over their edges).
  const chamberA = rect(g, CAP_L, WALL, 0, h - 2 * WALL, AIR_EMPTY);
  const chamberB = rect(g, 0, WALL, 0, h - 2 * WALL, AIR_EMPTY);

  // Barrel walls, end caps (the rod end's in two halves, round the rod), drillings to the ports.
  rect(g, 0, 0, w, WALL, METAL, { stroke: EDGE, 'stroke-width': 1 });
  rect(g, 0, h - WALL, w, WALL, METAL, { stroke: EDGE, 'stroke-width': 1 });
  rect(g, 0, 0, CAP_L, h, METAL_DARK, { stroke: EDGE, 'stroke-width': 1 });
  rect(g, w - CAP_R, 0, CAP_R, midY - ROD_H / 2, METAL_DARK, { stroke: EDGE, 'stroke-width': 1 });
  rect(g, w - CAP_R, midY + ROD_H / 2, CAP_R, midY - ROD_H / 2, METAL_DARK, {
    stroke: EDGE,
    'stroke-width': 1,
  });
  // The gland's seal round the rod.
  rect(g, w - CAP_R + 3, midY - ROD_H / 2 - 2, 4, 2, SEAL);
  rect(g, w - CAP_R + 3, midY + ROD_H / 2, 4, 2, SEAL);
  // A slanted drilling from port A into the end of chamber A; a straight one for B.
  const drillA = createSvgEl('polygon', {
    points: `${ports.a - 3},${h} ${ports.a + 3},${h} ${CAP_L + 5},${h - WALL} ${CAP_L},${h - WALL}`,
    fill: AIR_EMPTY,
    stroke: EDGE,
    'stroke-width': 0.75,
  });
  const drillB = rect(g, ports.b - 3, h - WALL, 6, WALL, AIR_EMPTY, {
    stroke: EDGE,
    'stroke-width': 0.75,
  });
  g.append(drillA);

  // The rod (chrome, with a highlight), the tip, then the piston and its seals.
  const rod = rect(g, 0, midY - ROD_H / 2, 0, ROD_H, CHROME, { stroke: EDGE, 'stroke-width': 1 });
  const rodShine = rect(g, 0, midY - ROD_H / 2 + 2, 0, 1.5, '#ffffff', { opacity: 0.8 });
  const tip = rect(g, 0, midY - rodTip.h / 2, rodTip.w, rodTip.h, METAL_DARK, {
    stroke: EDGE,
    'stroke-width': 1,
  });
  const piston = rect(g, 0, WALL, PISTON_W, h - 2 * WALL, METAL, {
    stroke: EDGE,
    'stroke-width': 1,
  });
  const sealTop = rect(g, 0, WALL, 3, 3, SEAL);
  const sealBottom = rect(g, 0, h - WALL - 3, 3, 3, SEAL);

  return {
    el: g,
    place(px, tipX) {
      // The piston's left face where the symbol's piston is; never into the end cap.
      const x = Math.max(CAP_L, px);
      placeRect(chamberA, CAP_L, x - CAP_L);
      placeRect(piston, x, PISTON_W);
      placeRect(sealTop, x + 3, 3);
      placeRect(sealBottom, x + 3, 3);
      const bStart = x + PISTON_W;
      placeRect(chamberB, bStart, w - CAP_R - bStart);
      placeRect(rod, bStart, tipX - bStart);
      placeRect(rodShine, bStart, tipX - bStart);
      placeRect(tip, tipX, rodTip.w);
    },
    setAir(pA, pB) {
      const a = airColor(pA);
      const b = airColor(pB);
      fill(chamberA, a);
      fill(drillA, a);
      fill(chamberB, b);
      fill(drillB, b);
    },
  };
}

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
  tube,
} from './style';

export interface CylinderCutaway {
  el: SVGGElement;
  /** Piston at `px` (the symbol's piston x) and the rod tip at `tipX`. */
  place(px: number, tipX: number): void;
  /** Gauge pressure, bar, in the cap-end chamber (A) and the rod-end one (B), and which of
   * them is emptying to atmosphere (shown amber, like an exhausting line). */
  setAir(pCap: number, pRod: number, venting?: { cap?: boolean; rod?: boolean }): void;
  /** Single-acting: which chamber holds the return spring (the other has the one port, at
   * `portX`); the spring chamber breathes to atmosphere. */
  setSingle(spring: 'cap' | 'rod', portX: number): void;
}

/** How far the rod-end cam reaches below the rod tip, and how much wider it is each side. */
export const CAM_DROP = 9;
const CAM_WIDEN = 3;
const WALL = 5;
const CAP_L = 6;
const CAP_R = 10;
const PISTON_W = 9;
const ROD_H = 10;

export function drawCylinderCutaway(
  w: number,
  h: number,
  ports: { a: number; b: number | null },
  rodTip: { w: number; h: number },
  portLead = 8,
): CylinderCutaway {
  const g = createSvgEl('g', { class: 'cutaway' });
  const midY = h / 2;
  // A short tube from each port up into the barrel (the lines' tubes run in through these).
  const stubA = tube(g, ports.a, h - 2, ports.a, h + portLead);
  const stubB = tube(g, ports.b ?? w - 15, h - 2, ports.b ?? w - 15, h + portLead);
  if (ports.b === null) stubB.el.style.display = 'none';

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
  // A slanted drilling from a port into the end of the cap-end chamber; a straight one into the
  // rod-end chamber.
  const capDrill = (x: number): string =>
    `${x - 3},${h} ${x + 3},${h} ${CAP_L + 5},${h - WALL} ${CAP_L},${h - WALL}`;
  const rodDrill = (x: number): string =>
    `${x - 3},${h} ${x + 3},${h} ${x + 3},${h - WALL} ${x - 3},${h - WALL}`;
  const drillA = createSvgEl('polygon', {
    points: capDrill(ports.a),
    fill: AIR_EMPTY,
    stroke: EDGE,
    'stroke-width': 0.75,
  });
  const drillB = createSvgEl('polygon', {
    points: rodDrill(ports.b ?? w - 15),
    fill: AIR_EMPTY,
    stroke: EDGE,
    'stroke-width': 0.75,
  });
  g.append(drillA, drillB);
  // Single-acting: the return spring, and which chamber it sits in.
  let springSide: 'cap' | 'rod' | null = null;
  const spring = createSvgEl('polyline', {
    points: '',
    fill: 'none',
    stroke: EDGE,
    'stroke-width': 1.5,
  });

  // The rod (chrome, with a highlight), the tip, then the piston and its seals.
  const rod = rect(g, 0, midY - ROD_H / 2, 0, ROD_H, CHROME, { stroke: EDGE, 'stroke-width': 1 });
  const rodShine = rect(g, 0, midY - ROD_H / 2 + 2, 0, 1.5, '#ffffff', { opacity: 0.8 });
  // The rod end carries a cam (a trip plate) reaching down below the rod: what runs over the
  // roller valves under it (cutaway/sensorReaders.ts) and pushes them in.
  const tip = createSvgEl('polygon', {
    points: '',
    fill: METAL_DARK,
    stroke: EDGE,
    'stroke-width': 1,
  });
  g.appendChild(tip);
  let tipAt = 0;
  function placeTip(x: number): void {
    tipAt = x;
    const top = midY - rodTip.h / 2;
    const bottom = midY + rodTip.h / 2 + CAM_DROP;
    const l = x - CAM_WIDEN;
    const r = x + rodTip.w + CAM_WIDEN;
    // Chamfered underneath, so the rollers ride up onto it.
    tip.setAttribute(
      'points',
      `${l},${top} ${r},${top} ${r},${bottom - 4} ${r - 4},${bottom} ${l + 4},${bottom} ${l},${bottom - 4}`,
    );
  }
  const piston = rect(g, 0, WALL, PISTON_W, h - 2 * WALL, METAL, {
    stroke: EDGE,
    'stroke-width': 1,
  });
  const sealTop = rect(g, 0, WALL, 3, 3, SEAL);
  const sealBottom = rect(g, 0, h - WALL - 3, 3, 3, SEAL);
  // The spring goes over the chambers but under the piston and rod.
  g.insertBefore(spring, rod);

  function zigzag(x0: number, x1: number): string {
    const n = Math.max(4, Math.min(12, 2 * Math.floor((x1 - x0) / 8)));
    const pts: string[] = [];
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n;
      const y = k === 0 || k === n ? midY : midY + (k % 2 ? -1 : 1) * (midY - WALL - 4);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }
  let lastPiston = CAP_L;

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
      placeTip(tipX);
      lastPiston = x;
      if (springSide === 'cap') spring.setAttribute('points', zigzag(CAP_L + 1, x - 1));
      else if (springSide === 'rod')
        spring.setAttribute('points', zigzag(bStart + 1, w - CAP_R - 1));
    },
    setSingle(side, portX) {
      springSide = side;
      // The one port's tube, at its end of the barrel.
      const air = side === 'rod' ? stubA : stubB;
      const none = side === 'rod' ? stubB : stubA;
      air.move(portX, h - 2, portX, h + portLead);
      air.el.style.display = '';
      none.el.style.display = 'none';
      // The air goes in at the port; the spring chamber's drilling is a small breather.
      drillA.setAttribute('points', side === 'rod' ? capDrill(portX) : capDrill(CAP_L + 8));
      drillB.setAttribute('points', side === 'cap' ? rodDrill(portX) : rodDrill(w - CAP_R - 6));
      this.place(lastPiston, tipAt);
    },
    setAir(pA, pB, venting = {}) {
      stubA.set(pA, venting.cap);
      stubB.set(pB, venting.rod);
      const a = airColor(pA, venting.cap);
      const b = airColor(pB, venting.rod);
      fill(chamberA, a);
      fill(drillA, a);
      fill(chamberB, b);
      fill(drillB, b);
    },
  };
}

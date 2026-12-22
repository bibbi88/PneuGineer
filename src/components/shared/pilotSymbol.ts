import { createSvgEl } from './svgHelpers';

/** Control (pilot) lines are dashed in ISO 1219-1, working lines solid. */
export const PILOT_LINE = {
  stroke: '#111',
  'stroke-width': 1.5,
  'stroke-dasharray': '4 3',
} as const;

const TRI_W = 18;
const TRI_H = 15;
/** The outline's own point reaches this far past the corner it is drawn to; the corner is held back
 * by it, so the point meets the valve wall instead of coming through it. */
const POINT = 1.6;

/** A dashed control line. */
export function pilotLine(x1: number, y1: number, x2: number, y2: number): SVGLineElement {
  return createSvgEl('line', { x1, y1, x2, y2, ...PILOT_LINE });
}

/** The air pilot's triangle - open, since a filled one means hydraulic - with its apex at
 * (`tipX`, `tipY`), pointing along (`dx`, `dy`). */
export function pilotTriangle(
  tipX: number,
  tipY: number,
  dx: number,
  dy: number,
  length = TRI_W,
  width = TRI_H,
): SVGPolygonElement {
  const bx = tipX - dx * length;
  const by = tipY - dy * length;
  const px = (-dy * width) / 2;
  const py = (dx * width) / 2;
  return createSvgEl('polygon', {
    points: `${tipX - dx * POINT},${tipY - dy * POINT} ${bx + px},${by + py} ${bx - px},${by - py}`,
    fill: '#fff',
    stroke: '#111',
    'stroke-width': 2,
  });
}

/** An air pilot on a valve's end face at `edgeX`, the same on every valve: the triangle with its
 * apex on the face, then the dashed control line out to the pilot port at `portX`. */
export function airPilot(
  side: 'left' | 'right',
  edgeX: number,
  cy: number,
  portX: number,
): [SVGPolygonElement, SVGLineElement] {
  const dir = side === 'left' ? 1 : -1;
  return [pilotTriangle(edgeX, cy, dir, 0), pilotLine(edgeX - dir * TRI_W, cy, portX, cy)];
}

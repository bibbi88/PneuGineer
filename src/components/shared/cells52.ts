import { addDoubleArrowMarker, createSvgEl } from './svgHelpers';

/** How a 5/2 valve's flow paths are drawn: one arrowhead, the way the air normally goes (1 to an
 * outlet, an outlet to exhaust), or one at each end. Only the drawing. */
export type FlowArrows = 'single' | 'double';

export const FLOW_ARROWS_LABELS: Record<FlowArrows, string> = {
  single: 'One direction',
  double: 'Both directions',
};

export function readFlowArrows(v: unknown): FlowArrows {
  return v === 'double' ? 'double' : 'single';
}

/** A blocked port: a short line in from the cell wall with a bar across it - short enough to stay
 * well clear of the cell's side wall, 10 from the port. */
export const BLOCKED_LEN = 10;
export const BLOCKED_BAR_HALF = 5;

export interface Cells52 {
  /** [1->4 / 2->3 with 5 blocked, 1->2 / 4->5 with 3 blocked], side by side from x 0. */
  cells: [SVGGElement, SVGGElement];
  setFlowArrows(arrows: FlowArrows): void;
}

/** The two cells of every 5/2 valve's symbol. */
export function drawCells52(
  svg: SVGSVGElement,
  geo: { w0: number; h0: number; stroke: number; cellArrowInset: number },
  arrowId: string,
): Cells52 {
  addDoubleArrowMarker(svg, arrowId);
  const W = geo.w0;
  const H = geo.h0;
  const left = geo.cellArrowInset;
  const right = W - geo.cellArrowInset;
  const arrows: SVGLineElement[] = [];

  const line = (x1: number, y1: number, x2: number, y2: number): SVGLineElement =>
    createSvgEl('line', { x1, y1, x2, y2, stroke: '#111', 'stroke-width': geo.stroke });
  const arrow = (x1: number, y1: number, x2: number, y2: number): SVGLineElement => {
    const el = line(x1, y1, x2, y2);
    el.setAttribute('marker-end', `url(#${arrowId})`);
    arrows.push(el);
    return el;
  };
  const cell = (x: number, outlet: number, vented: number): SVGGElement => {
    const g = createSvgEl('g', x ? { transform: `translate(${x},0)` } : {});
    g.append(
      createSvgEl('rect', {
        x: 0,
        y: 0,
        width: W,
        height: H,
        fill: '#fff',
        stroke: '#111',
        'stroke-width': geo.stroke,
      }),
      arrow(W / 2, H, outlet, 0),
      arrow(vented, 0, vented, H),
      // The exhaust under the outlet being fed is the one that's shut.
      line(outlet, H, outlet, H - BLOCKED_LEN),
      line(outlet - BLOCKED_BAR_HALF, H - BLOCKED_LEN, outlet + BLOCKED_BAR_HALF, H - BLOCKED_LEN),
    );
    return g;
  };

  return {
    cells: [cell(0, left, right), cell(W, right, left)],
    setFlowArrows(mode) {
      for (const el of arrows) {
        if (mode === 'double') el.setAttribute('marker-start', `url(#${arrowId})`);
        else el.removeAttribute('marker-start');
      }
    },
  };
}

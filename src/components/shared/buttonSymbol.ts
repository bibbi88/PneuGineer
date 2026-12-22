import { createSvgEl } from './svgHelpers';

/** How a push button's head is drawn: rounded (ISO 1219-1's push button) or a plain bar (manual
 * control in general). Only the drawing. */
export type ButtonHead = 'round' | 'plain';

export const BUTTON_HEAD_LABELS: Record<ButtonHead, string> = {
  round: 'Push button (rounded)',
  plain: 'General manual (bar)',
};

export function readButtonHead(v: unknown): ButtonHead {
  return v === 'plain' ? 'plain' : 'round';
}

/** A push button on the end face at `edgeX`: two arms out to its head. */
export function buttonSymbol(
  side: 'left' | 'right',
  edgeX: number,
  cy: number,
  head: ButtonHead,
): SVGElement[] {
  const dir = side === 'left' ? -1 : 1;
  const out = edgeX + dir * 20;
  const stroke = { stroke: '#111', 'stroke-width': 2 };
  const line = (x1: number, y1: number, x2: number, y2: number): SVGElement =>
    createSvgEl('line', { x1, y1, x2, y2, ...stroke });
  return [
    line(edgeX, cy - 10, out, cy - 10),
    line(edgeX, cy + 10, out, cy + 10),
    head === 'plain'
      ? line(out, cy - 20, out, cy + 20)
      : createSvgEl('path', {
          d: `M ${out} ${cy - 16} V ${cy + 16} A 16 16 0 0 ${dir < 0 ? 1 : 0} ${out} ${cy - 16} Z`,
          fill: '#fff',
          ...stroke,
        }),
  ];
}

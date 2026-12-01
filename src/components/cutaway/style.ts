/**
 * The cutaway view's look (app/componentView.ts): the parts in section, as in a textbook
 * drawing - metal in greys, the rod chrome, seals black, and the air in each chamber tinted red
 * by its pressure (the same red as a pressurized line), white at atmospheric pressure.
 */
import { createSvgEl, setAttrIfChanged } from '../shared/svgHelpers';

export const METAL = '#a3abb6';
export const METAL_DARK = '#6b7480';
export const EDGE = '#374151';
export const CHROME = '#dde3ea';
export const SEAL = '#1f2937';
export const AIR_EMPTY = '#ffffff';

/** Supply pressure, bar: a chamber at it is shown fully tinted. */
const FULL_BAR = 6;

/** The air's colour at `bar` (gauge): white at 0, deepening to the line red's tint at supply
 * pressure - or, for air on its way out to atmosphere (`venting`), the exhaust lines' amber. */
export function airColor(bar: number, venting = false): string {
  const f = Math.max(0, Math.min(1, bar / FULL_BAR));
  if (f < 0.01) return AIR_EMPTY;
  // Venting air shows up even when it's nearly out: never fainter than a third.
  const k = venting ? Math.max(f, 0.35) : f;
  const mix = (a: number, b: number): number => Math.round(a + (b - a) * k);
  return venting
    ? `rgb(${mix(255, 240)},${mix(255, 160)},${mix(255, 40)})`
    : `rgb(${mix(255, 224)},${mix(255, 72)},${mix(255, 72)})`;
}

export function rect(
  parent: SVGElement,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  extra: Record<string, string | number> = {},
): SVGRectElement {
  const r = createSvgEl('rect', {
    x,
    y,
    width: Math.max(0, width),
    height: Math.max(0, height),
    fill,
    ...extra,
  });
  parent.appendChild(r);
  return r;
}

/** Moves/resizes `r` (only what changed - these run every frame). */
export function placeRect(r: SVGRectElement, x: number, width: number): void {
  setAttrIfChanged(r, 'x', x.toFixed(2));
  setAttrIfChanged(r, 'width', Math.max(0, width).toFixed(2));
}

export function fill(el: SVGElement, color: string): void {
  setAttrIfChanged(el, 'fill', color);
}

/** Shows `show` and hides `hide` - the symbol's own artwork or the cutaway's. Inline styles, so
 * an export or the video recorder (which copy the drawing) show the same as the screen. */
export function showView(show: Element[], hide: Element[]): void {
  for (const el of show) (el as SVGElement).style.display = '';
  for (const el of hide) (el as SVGElement).style.display = 'none';
}

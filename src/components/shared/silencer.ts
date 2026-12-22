import { createSvgEl } from './svgHelpers';
import type { PortDef } from '../../core/types';

/**
 * What is on a port that lets air out: nothing (an open port, free to wire), a plain exhaust (the
 * open triangle), or a silencer (the box with baffles). The plain exhaust is stored as 'silencer'
 * because that is what the triangle was called when it was the only choice - so every project
 * saved before looks the same.
 */
export type SilencerOption = 'none' | 'silencer' | 'muffler';

export const PORT_END_LABELS: Record<SilencerOption, string> = {
  none: 'Port',
  silencer: 'Exhaust',
  muffler: 'Silencer',
};

const STROKE = { fill: '#fff', stroke: '#111', 'stroke-width': 1.5 };

/** The exhaust and silencer symbols attached directly outside a port - drawn as part of the
 * component's own artwork rather than a separate wired component, so they move with the valve
 * automatically and need no wire of their own. `dir` is the direction (in local +y units) they
 * extend away from the port. setSilencerState shows the one fitted. */
export function createSilencerSymbol(cx: number, cy: number, dir: 1 | -1): SVGGElement {
  const g = createSvgEl('g', { class: 'silencerSymbol' });
  const y = (d: number): number => cy + dir * d;
  const triangle = (from: number, halfWidth: number, len: number): SVGPolygonElement =>
    createSvgEl('polygon', {
      points: `${cx - halfWidth},${y(from)} ${cx + halfWidth},${y(from)} ${cx},${y(from + len)}`,
      ...STROKE,
    });

  const exhaust = createSvgEl('g', { 'data-end': 'silencer' });
  exhaust.append(triangle(0, 7, 16));

  // Baffles reaching in from alternate sides, and the exhaust triangle at the far end.
  const muffler = createSvgEl('g', { 'data-end': 'muffler' });
  muffler.append(
    createSvgEl('rect', { x: cx - 7, y: Math.min(y(0), y(18)), width: 14, height: 18, ...STROKE }),
    createSvgEl('path', {
      d: `M ${cx - 7} ${y(4.5)} h 7 M ${cx + 7} ${y(9)} h -7 M ${cx - 7} ${y(13.5)} h 7`,
      ...STROKE,
      fill: 'none',
    }),
    triangle(18, 5, 7),
  );
  g.append(exhaust, muffler);
  return g;
}

/** Keeps a port's own connector dot and its exhaust/silencer symbol in sync with each other: a
 * port with either is physically occupied, so its connector dot hides (matching the "hidden while
 * connected" treatment a wired port already gets) and stops accepting clicks - both wiring it and
 * the port right-click menu's own "add pressure source" no longer make sense once something is
 * already attached there. */
export function setSilencerState(port: PortDef, symbol: SVGGElement, option: SilencerOption): void {
  const active = option !== 'none';
  // Lets the port right-click menu find the symbol standing in for this port while it's
  // occupied (see interaction/portContextMenu.ts).
  symbol.dataset.port = port.key;
  symbol.style.display = active ? '' : 'none';
  for (const end of Array.from(symbol.children) as SVGElement[]) {
    end.style.display = end.dataset.end === option ? '' : 'none';
  }
  port.el.classList.toggle('portSilenced', active);
  port.el.style.pointerEvents = active ? 'none' : '';
}

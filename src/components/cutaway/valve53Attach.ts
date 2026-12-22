/**
 * Gives a 5/3 valve (valve53Mono.ts's body: the 5/3 pilot valve, the 5/3 solenoid valve, the
 * configurable 5/3) its cutaway: the 5/2's body and five-land spool (valve52Cutaway.ts), held in
 * the centre by a spring at each end and pushed one way or the other by the ends' actuators;
 * the lands in the centre position set by the valve's centre function (LANDS_53). The symbol's
 * sliding artwork and lead lines are hidden while it shows; its ports and their numbers stay.
 */
import type { Component, PortDef, SimStepContext } from '../../core/types';
import { drawValve52Cutaway, LANDS_53, type Valve52End } from './valve52Cutaway';
import { attachCutaway } from './attach';

export type Valve53State = 'L' | 'C' | 'R';
export type Valve53Centre = 'closed' | 'exhaust' | 'pressure';

/** Lands slide at this many px a second (a position change in about 0.1 s). */
const LAND_SPEED = 160;

export function attachValve53Cutaway(
  comp: Component,
  svg: SVGSVGElement,
  geo: { w0: number; h0: number; gx0: number; gy0: number; fixedPortLead: number },
  gInner: SVGGElement,
  opts: {
    state(): Valve53State;
    centre(): Valve53Centre;
    ends(): [Valve52End, Valve52End];
    /** The air pilot ports, where there are any (they slide with the symbol). */
    pilots?: { p14?: PortDef; p12?: PortDef };
  },
): void {
  const cut = drawValve52Cutaway(geo.h0, geo.fixedPortLead);
  cut.el.setAttribute('transform', `translate(${geo.gx0},${geo.gy0})`);
  cut.setCentringSprings(true);
  const target = (): number[] => {
    const s = opts.state();
    return [...(s === 'C' ? LANDS_53[opts.centre()] : LANDS_53[s])];
  };
  let lands = target();
  const art = (): Element[] =>
    [
      ...gInner.querySelectorAll('*'),
      ...svg.querySelectorAll(':scope > line, .pilotSupplyLine'),
    ].filter(
      (el) =>
        el.tagName !== 'g' &&
        el.tagName !== 'text' &&
        el.tagName !== 'title' &&
        !el.classList.contains('port') &&
        !el.closest('marker'),
    );
  attachCutaway(
    comp,
    svg,
    {
      el: cut.el,
      update(dt: number, ctx: SimStepContext | null) {
        const s = opts.state();
        const shift = s === 'L' ? 0 : s === 'C' ? -geo.w0 : -geo.w0 * 2;
        const at = (p?: PortDef): number | null =>
          p ? shift + Number(p.el.getAttribute('cx') ?? 0) : null;
        const x14 = at(opts.pilots?.p14);
        const x12 = at(opts.pilots?.p12);
        const y = Number(opts.pilots?.p14?.el.getAttribute('cy') ?? geo.h0 / 2);
        cut.placePilots(x14 ?? -30, x12 ?? 110, y);
        cut.setEnds(...opts.ends());
        const to = target();
        lands = ctx
          ? lands.map((x, i) => {
              const d = to[i]! - x;
              return x + Math.sign(d) * Math.min(Math.abs(d), dt * LAND_SPEED);
            })
          : to;
        cut.placeLands(lands);
        cut.setAir((p) => (ctx ? ctx.pressureAt(p) : 0));
      },
    },
    art,
  );
}

/**
 * Gives a valve built on the 5/2 body (valve52.ts's drawValve52Body: the configurable 5/2, the
 * solenoid 5/2s) its cutaway: the spool sliding to the side its state says, the end actuators
 * drawn as the real parts. The symbol's sliding artwork (gInner) is hidden while it shows - its
 * ports and their numbers stay.
 */
import type { Component, SimStepContext } from '../../core/types';
import { drawValve52Cutaway, type Valve52End } from './valve52Cutaway';
import { attachCutaway, ease } from './attach';

export function attachValve52Cutaway(
  comp: Component,
  svg: SVGSVGElement,
  geo: {
    w0: number;
    h0: number;
    gx0: number;
    gy0: number;
    pilotLinkGap: number;
    pilotPortOffset: number;
    fixedPortLead: number;
  },
  gInner: SVGGElement,
  opts: {
    /** 0: pushed right (1->4, the 14 side working); 1: left (1->2). */
    state(): 0 | 1;
    ends(): [Valve52End, Valve52End];
  },
): void {
  const cut = drawValve52Cutaway(geo.h0, geo.fixedPortLead);
  cut.el.setAttribute('transform', `translate(${geo.gx0},${geo.gy0})`);
  const reach = geo.pilotLinkGap + geo.pilotPortOffset;
  let spool = opts.state() === 0 ? 1 : 0;
  // The symbol's sliding artwork, and its lead lines into the ports (the cutaway's tubes
  // replace them).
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
        const state = opts.state();
        const shift = state === 0 ? 0 : -geo.w0;
        cut.placePilots(shift - reach, shift + geo.w0 * 2 + reach);
        cut.setEnds(...opts.ends());
        spool = ctx ? ease(spool, state === 0 ? 1 : 0, dt, 10) : state === 0 ? 1 : 0;
        cut.placeSpool(spool);
        cut.setAir((p) => (ctx ? ctx.pressureAt(p) : 0));
      },
    },
    art,
  );
}

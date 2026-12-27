/**
 * Hooks a component's cutaway (app/componentView.ts) into it: shows it instead of the symbol's
 * own artwork while the cutaway view is on, under the ports; animates it after each simulation
 * step from that step's context (pressures at the ports...); and shows it at rest, air at
 * atmospheric pressure, whenever the simulation stops.
 */
import type { Component, SimStepContext } from '../../core/types';
import { followComponentView } from '../../app/componentView';
import { appState } from '../../app/AppState';
import { Modes } from '../../app/modes';
import { showView } from './style';

export interface CutawayPart {
  el: SVGGElement;
  /** After a step (`ctx`), or at rest (`ctx` null: stopped). */
  update(dt: number, ctx: SimStepContext | null): void;
}

/** The artwork in `g` that is the symbol itself - everything but the ports and their numbers. */
export function symbolArtIn(g: Element): Element[] {
  return [...g.children].filter(
    (el) =>
      !el.classList.contains('port') &&
      !el.classList.contains('silencerSymbol') &&
      el.tagName !== 'text' &&
      !el.classList.contains('cutaway'),
  );
}

export function attachCutaway(
  comp: Component,
  parent: Element,
  cut: CutawayPart,
  symbolArt: Element[] | (() => Element[]),
): void {
  const firstPort = [...parent.children].find((el) => el.classList.contains('port')) ?? null;
  parent.insertBefore(cut.el, firstPort);
  const art = (): Element[] => (typeof symbolArt === 'function' ? symbolArt() : symbolArt);
  let view = 'symbol';
  const apply = (): void => {
    if (view === 'cutaway') showView([cut.el], art());
    else showView(art(), [cut.el]);
  };
  followComponentView(comp.el, (v) => {
    view = v;
    apply();
  });
  // Artwork redrawn by a setting (another actuator...) is hidden again.
  if (typeof symbolArt === 'function')
    appState.onChange(() => view === 'cutaway' && apply(), comp.el);
  cut.update(0, null);
  const atRest = (): void => {
    if (appState.mode === Modes.STOP) cut.update(0, null);
  };
  appState.onModeChange(atRest, comp.el);
  // A setting changed (a throttle's opening...): shown at once.
  appState.onChange(atRest, comp.el);
  // Settings and position loaded into it: drawn as they are, also for one that never joins the
  // circuit and so hears of no change (the component guide's pictures).
  let stepped = false;
  const restoreModel = comp.restore.bind(comp);
  comp.restore = (data: Record<string, unknown>): void => {
    restoreModel(data);
    apply();
    if (stepped) atRest();
    else cut.update(0, null);
  };
  const stepModel = comp.step?.bind(comp);
  comp.step = (dt: number, ctx: SimStepContext): void => {
    stepped = true;
    stepModel?.(dt, ctx);
    cut.update(dt, safeCtx(ctx));
  };
}

/** `ctx` with a pressure lookup even where the caller gave none (tests stepping a component on
 * its own): the cutaway reads every port's pressure, the component itself may not. */
export function safeCtx(ctx: SimStepContext): SimStepContext {
  if (typeof ctx.pressureAt === 'function' && typeof ctx.isPressurized === 'function') return ctx;
  return {
    ...ctx,
    pressureAt: typeof ctx.pressureAt === 'function' ? ctx.pressureAt : () => 0,
    isPressurized: typeof ctx.isPressurized === 'function' ? ctx.isPressurized : () => false,
  };
}

/** Eases `from` toward `to` at `perSecond` (a full 0..1 travel in 1/perSecond s). */
export function ease(from: number, to: number, dt: number, perSecond: number): number {
  if (dt <= 0) return to;
  const d = to - from;
  return from + Math.sign(d) * Math.min(Math.abs(d), dt * perSecond);
}

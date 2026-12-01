/**
 * The working parts some 3/2 valves have beside the valve itself, for their cutaways (see
 * slidingValve32.ts's CutawayExtra): the time delay valve's reservoir and throttle, the
 * counter's drum, the pressure sequence valve's pilot stage. Drawn in the 3/2 body's
 * coordinates (body from x 30, 60 high); the ports they join slide with the symbol (`shift`).
 */
import type { SimStepContext } from '../../core/types';
import type { CutawayExtra } from '../shared/slidingValve32';
import { createSvgEl } from '../shared/svgHelpers';
import { AIR_EMPTY, EDGE, METAL, METAL_DARK, airColor, fill, rect, tube } from './style';

const BODY_L = 30;
const CY = 30;

/** A reservoir, filled through a throttle from port 12: the valve switches once it's full
 * enough. `tankBar` gives its pressure (gauge, bar); `throttle` how open the needle is (0..1). */
export function timerExtra(
  portX: number,
  tankBar: (ctx: SimStepContext | null) => number,
  throttle: () => number,
): CutawayExtra {
  return {
    pilotBar: (ctx) => tankBar(ctx),
    draw(g) {
      const inlet = tube(g, portX, CY, -64, CY);
      const outlet = tube(g, -26, CY, BODY_L + 2, CY);
      // The reservoir: a small tank, its air shown filling.
      rect(g, -66, 10, 42, 40, METAL, { stroke: EDGE, 'stroke-width': 1.5, rx: 8 });
      const air = rect(g, -62, 14, 34, 32, AIR_EMPTY, { rx: 5 });
      // The throttle on its inlet: a needle screwed down into the tube.
      const needle = createSvgEl('polygon', {
        points: '',
        fill: '#c3c9d1',
        stroke: EDGE,
        'stroke-width': 1,
      });
      const knob = rect(g, -88, 12, 12, 6, '#4b5563', { stroke: EDGE, 'stroke-width': 1, rx: 1.5 });
      void knob;
      g.append(needle);
      return {
        update(ctx, shift) {
          inlet.move(portX + shift, CY, -64, CY);
          const tip = CY - 3 + (1 - Math.max(0, Math.min(1, throttle()))) * 5;
          needle.setAttribute('points', `-85,18 -79,18 -79,${tip - 3} -82,${tip} -85,${tip - 3}`);
          const p12 = ctx?.pressureAt('12') ?? 0;
          const tank = tankBar(ctx);
          inlet.set(p12);
          outlet.set(tank);
          fill(air, airColor(tank));
        },
      };
    },
  };
}

/** The counter's drum: counts the pulses on port 12 (Z) and switches the valve at the preset;
 * port 10 (Y) sets it back. */
export function counterExtra(
  ports: { zX: number; yX: number; yY: number },
  count: () => number,
  preset: () => number,
): CutawayExtra {
  return {
    pilotBar: () => (count() >= preset() ? 6 : 0),
    draw(g) {
      const z = tube(g, ports.zX, CY, -56, CY);
      const y = tube(g, ports.yX, ports.yY, ports.yX, 50);
      const toValve = tube(g, -6, CY, BODY_L + 2, CY);
      rect(g, -58, 8, 54, 44, METAL_DARK, { stroke: EDGE, 'stroke-width': 1.5, rx: 3 });
      // The counting window: the count, and the preset under it.
      rect(g, -52, 13, 42, 20, '#111827', { rx: 2 });
      const countText = createSvgEl('text', {
        x: -31,
        y: 28,
        'text-anchor': 'middle',
        'font-size': 14,
        'font-family': 'ui-monospace, monospace',
        fill: '#f2c94c',
      });
      const presetText = createSvgEl('text', {
        x: -31,
        y: 46,
        'text-anchor': 'middle',
        'font-size': 9,
        fill: '#e5e7eb',
      });
      g.append(countText, presetText);
      return {
        update(ctx, shift) {
          z.move(ports.zX + shift, CY, -56, CY);
          y.move(ports.yX + shift, ports.yY, ports.yX + shift, 50);
          z.set(ctx?.pressureAt('12') ?? 0);
          y.set(ctx?.pressureAt('10') ?? 0);
          toValve.set(count() >= preset() ? 6 : 0);
          countText.textContent = String(count());
          presetText.textContent = `of ${preset()}`;
        },
      };
    },
  };
}

/** The pressure sequence valve's pilot stage: the signal at port 12 pushes a small piston up
 * against the set spring; once it's over the set pressure the piston opens and the valve
 * switches. */
export function sequenceExtra(
  stage: { x: number; portY: number; top: number; bottom: number; halfW: number },
  setBar: () => number,
  active: () => boolean,
): CutawayExtra {
  return {
    pilotBar: (ctx) => (active() ? ctx.pressureAt('1') : 0),
    draw(g) {
      const inlet = tube(g, stage.x, stage.portY, stage.x, stage.bottom - 2);
      const toValve = tube(g, stage.x + stage.halfW - 2, CY, BODY_L + 2, CY);
      rect(
        g,
        stage.x - stage.halfW,
        stage.top - 14,
        stage.halfW * 2,
        stage.bottom - stage.top + 14,
        METAL,
        {
          stroke: EDGE,
          'stroke-width': 1.5,
          rx: 3,
        },
      );
      const chamber = rect(
        g,
        stage.x - stage.halfW + 5,
        stage.bottom - 10,
        stage.halfW * 2 - 10,
        8,
        AIR_EMPTY,
      );
      const piston = rect(g, stage.x - stage.halfW + 5, 0, stage.halfW * 2 - 10, 4, METAL_DARK, {
        stroke: EDGE,
        'stroke-width': 0.75,
      });
      const spring = createSvgEl('polyline', {
        points: '',
        fill: 'none',
        stroke: EDGE,
        'stroke-width': 1.25,
      });
      g.append(spring);
      return {
        update(ctx, shift) {
          // Port 12 slides with the symbol: the tube follows it.
          inlet.move(stage.x + shift, stage.portY, stage.x, stage.bottom - 2);
          const p12 = ctx?.pressureAt('12') ?? 0;
          // The piston rises with the signal's share of the set pressure, the spring squeezed.
          const rise = Math.max(0, Math.min(1, p12 / Math.max(setBar(), 0.1))) * 8;
          const py = stage.bottom - 14 - rise;
          piston.setAttribute('y', py.toFixed(1));
          const top = stage.top - 12;
          const pts: string[] = [];
          const n = 6;
          for (let k = 0; k <= n; k++) {
            const yy = top + ((py - top) * k) / n;
            const xx = k === 0 || k === n ? stage.x : stage.x + (k % 2 ? -6 : 6);
            pts.push(`${xx.toFixed(1)},${yy.toFixed(1)}`);
          }
          spring.setAttribute('points', pts.join(' '));
          fill(chamber, airColor(p12));
          inlet.set(p12);
          toValve.set(active() ? (ctx?.pressureAt('1') ?? 0) : 0);
        },
      };
    },
  };
}

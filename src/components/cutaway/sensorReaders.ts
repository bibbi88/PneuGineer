/**
 * In the cutaway view, the switches a cylinder's sensors stand for, drawn where they physically
 * sit: under the rod's path at each sensor's position, roller up, so the rod's tip runs over the
 * roller and pushes its plunger in - the moment the limit valve (or electric limit switch)
 * switches. A one-way roller only pushes in one direction; the other way its lever folds over
 * and the plunger stays out.
 */
import { appState } from '../../app/AppState';
import { createSvgEl, setAttrIfChanged } from '../shared/svgHelpers';
import { isInSensorRange, type CylinderSensor } from '../shared/sensorPositions';
import { EDGE, METAL, METAL_DARK, rect } from './style';

export type ReaderKind = 'roller' | 'oneWayExtend' | 'oneWayRetract' | 'electric';

interface Reader {
  sensor: CylinderSensor;
  kind: ReaderKind;
  roller: SVGCircleElement;
  plunger: SVGRectElement;
  lever: SVGLineElement;
  x: number;
}

const ROLLER_R = 4.5;
/** How far the rod tip pushes the roller in. */
const TRAVEL = 4;
const BODY_W = 18;
const BODY_H = 16;

/** What reads `label`: a roller limit valve (and which kind), an electric contact, or nothing. */
function readerOf(label: string): ReaderKind | null {
  const target = label.trim().toUpperCase();
  let found: ReaderKind | null = null;
  for (const comp of appState.components) {
    const snap = comp.snapshot() as Record<string, unknown>;
    const is = (v: unknown): boolean => typeof v === 'string' && v.trim().toUpperCase() === target;
    if (comp.type === 'limitValve32' && is(snap.sensorKey)) {
      const r = snap.roller;
      return r === 'oneWayExtend' || r === 'oneWayRetract' ? r : 'roller';
    }
    if (is(snap.key) || is(snap.sensor14) || is(snap.sensor12)) found ??= 'electric';
  }
  return found;
}

export interface SensorReaders {
  el: SVGGElement;
  /** Redraws the switches: one per sensor something reads, at `xAt(pos)` along the rod. */
  draw(sensors: CylinderSensor[], xAt: (pos: number) => number): void;
  /** Rod at `pos`, moving `dir` (+1 out, -1 in, 0 still). Pressed wherever the rod is over a
   * roller - stopped too: a cylinder at rest sits on its a0 valve. */
  update(pos: number, dir: number): void;
}

/** `tipBottom`: the rod tip's lower edge - where the rollers ride. */
export function createSensorReaders(tipBottom: number): SensorReaders {
  const el = createSvgEl('g', { class: 'cutawayReaders' });
  let readers: Reader[] = [];
  const restY = tipBottom + ROLLER_R - TRAVEL;

  return {
    el,
    draw(sensors, xAt) {
      el.replaceChildren();
      readers = [];
      for (const sensor of sensors) {
        const kind = readerOf(sensor.label);
        if (!kind) continue;
        const x = xAt((sensor.minPct + sensor.maxPct) / 200);
        const bodyTop = restY + ROLLER_R + 6;
        const g = createSvgEl('g');
        const title = createSvgEl('title');
        title.textContent =
          kind === 'electric'
            ? `Limit switch ${sensor.label.toUpperCase()}`
            : `Roller valve ${sensor.label.toUpperCase()}${kind === 'roller' ? '' : ' (one-way)'}`;
        g.appendChild(title);
        // The body: grey for a pneumatic valve, dark blue for an electric switch.
        rect(g, x - BODY_W / 2, bodyTop, BODY_W, BODY_H, kind === 'electric' ? '#334e7d' : METAL, {
          stroke: EDGE,
          'stroke-width': 1,
          rx: 2,
        });
        const plunger = rect(g, x - 2, restY, 4, bodyTop - restY, METAL_DARK, {
          stroke: EDGE,
          'stroke-width': 0.75,
        });
        // A one-way roller sits on a hinged lever (the line); a plain one straight on the plunger.
        const lever = createSvgEl('line', {
          x1: x,
          y1: restY,
          x2: x,
          y2: restY,
          stroke: EDGE,
          'stroke-width': 1.5,
        });
        const roller = createSvgEl('circle', {
          cx: x,
          cy: restY,
          r: ROLLER_R,
          fill: '#e5e7eb',
          stroke: EDGE,
          'stroke-width': 1.25,
        });
        g.append(lever, roller);
        el.appendChild(g);
        readers.push({ sensor, kind, roller, plunger, lever, x });
      }
    },
    update(pos, dir) {
      for (const r of readers) {
        const over = isInSensorRange(pos, r.sensor);
        const oneWay = r.kind === 'oneWayExtend' || r.kind === 'oneWayRetract';
        const trips = !oneWay || (r.kind === 'oneWayExtend' ? dir >= 0 : dir <= 0);
        const pressed = over && trips;
        // Folded: the one-way lever tipped over the way the rod is going, plunger left out.
        const folded = over && !trips;
        const cy = restY + (pressed ? TRAVEL : 0);
        const cx = r.x + (folded ? Math.sign(dir || 1) * ROLLER_R * 1.6 : 0);
        setAttrIfChanged(r.roller, 'cx', cx.toFixed(2));
        setAttrIfChanged(r.roller, 'cy', cy.toFixed(2));
        setAttrIfChanged(r.lever, 'x2', cx.toFixed(2));
        setAttrIfChanged(r.lever, 'y2', cy.toFixed(2));
        setAttrIfChanged(r.lever, 'y1', (restY + (pressed ? TRAVEL : 0) + ROLLER_R + 2).toFixed(2));
        const bodyTop = restY + ROLLER_R + 6;
        const top = restY + (pressed ? TRAVEL : 0);
        setAttrIfChanged(r.plunger, 'y', top.toFixed(2));
        setAttrIfChanged(r.plunger, 'height', Math.max(0, bodyTop - top).toFixed(2));
        r.roller.classList.toggle('cutawayRollerOn', pressed);
      }
    },
  };
}

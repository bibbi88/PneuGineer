import type { Component, PortConnection, SimStepContext } from '../core/types';
import { uid } from '../core/ids';
import { timerExtra } from './cutaway/valve32Extras';
import { buildComponentShell, createSvgEl, createPort } from './shared/svgHelpers';
import {
  buildSlidingValve32Body,
  SLIDING_VALVE_32_DEFAULT_GEOMETRY,
  type SlidingValve32Geometry,
  SLIDING_VALVE_W,
  SLIDING_VALVE_H,
  SLIDING_VALVE_OFFSET_X,
  SLIDING_VALVE_OFFSET_Y,
} from './shared/slidingValve32';
import { pilotLine, pilotTriangle } from './shared/pilotSymbol';
import type { SilencerOption } from './shared/silencer';
import { addSpringZigzag, SPRING_DEFAULT_GEOMETRY } from './shared/spring';
import { drawBallCheckSymbol } from './shared/checkValveSymbol';
import { appState } from '../app/AppState';
import type { FlowDevice } from '../sim/flowNetwork';
import { BAR, fromGaugeBar, isoMassFlow, P_ATM } from '../sim/flowModel';

/** Flow mode: the reservoir behind the throttle, m³. */
const RESERVOIR_VOLUME = 20e-6;
/** Flow mode: reservoir pressure (gauge, bar) at which the valve switches. */
const SWITCH_BAR = 3;
/** Flow mode: reservoir pressure (gauge, bar) below which it switches back - well under the
 * 1.5 bar a pilot needs (PILOT_MIN_BAR), as a real valve's spring returns it only once the
 * pilot is nearly gone. Without this gap, used as a pulse valve, it would open again while its
 * venting supply line still held enough pressure to pilot the next valve. */
const RELEASE_BAR = 1;
/** Flow mode: the check valve's free-flow capacity, dm³/(s·bar) - fast enough that the
 * reservoir fills (off-delay) or empties (on-delay) almost at once. */
const CHECK_CONDUCTANCE = 0.6;
const RT = 287 * 293.15;

/** Seconds the reservoir takes, through a conductance of 1 dm³/(s·bar), to fill from
 * atmospheric to the switching pressure off a 6 bar line (`filling`), or to empty from 6 bar
 * down to the release pressure into an open line. Time scales exactly with 1 / conductance, so the throttle that
 * gives a set delay at 6 bar is (this / delay) - and a lower supply then takes longer, as on a
 * real valve. */
function referenceTime(filling: boolean): number {
  const line = filling ? fromGaugeBar(6) : P_ATM;
  let p = filling ? P_ATM : fromGaugeBar(6);
  const target = fromGaugeBar(filling ? SWITCH_BAR : RELEASE_BAR);
  const h = 1e-5;
  let t = 0;
  while (filling ? p < target : p > target) {
    p += (RT * isoMassFlow(line, p, 1) * h) / RESERVOIR_VOLUME;
    t += h;
  }
  return t;
}
const FILL_REFERENCE = referenceTime(true);
const EMPTY_REFERENCE = referenceTime(false);

export const TIME_DELAY_VALVE_TYPE = 'timeDelayValve';
function defaultName(offDelay: boolean, normallyOpen: boolean): string {
  return `Time delay valve, ${offDelay ? 'off' : 'on'}-delay${normallyOpen ? ', normally open' : ''}`;
}

/** Room added on each side of the canvas for the pilot circuit drawn left of the valve. Equal on
 * both sides, so the canvas center - which is what the component's position is - stays put and
 * diagrams saved with the older, clock-symbol artwork keep the valve exactly where it was. */
const PILOT_ROOM = 60;
const GEOMETRY: SlidingValve32Geometry = {
  ...SLIDING_VALVE_32_DEFAULT_GEOMETRY,
  offsetX: SLIDING_VALVE_OFFSET_X + PILOT_ROOM,
};

// Extra right-side room for the spring symbol, beyond the offset already reserved on the left.
// (+50/+34 rather than the "natural" +48/+30: chosen so ports 1/2/3 land exactly on the 10px
// grid relative to this canvas's own center - see src/core/grid.ts.)
const SVG_W = GEOMETRY.offsetX + SLIDING_VALVE_W + 50 + PILOT_ROOM;
const SVG_H = SLIDING_VALVE_OFFSET_Y + SLIDING_VALVE_H + 34;
const DEFAULT_DELAY_SEC = 1.0;

export interface TimeDelayValveGeometry {
  /** x of the pilot port 12, relative to the mover's own origin (the valve's left wall). */
  pilotPortX: number;
  /** x of the pilot triangle's base and tip (the tip touches the valve's left wall). */
  pilotBaseX: number;
  pilotTipX: number;
  pilotHalfHeight: number;
  /** x where the reservoir hangs off the pilot line, and the reservoir's size/position below it. */
  reservoirX: number;
  reservoirW: number;
  reservoirH: number;
  reservoirTop: number;
  /** Center x of the one-way flow control (throttle + bypass check valve), its half-length, and
   * how far above the pilot line the check valve's bypass runs. */
  flowControlX: number;
  flowControlHalf: number;
  bypassRise: number;
  /** Dash-dot frame round the whole assembly, relative to the valve body. */
  framePadLeft: number;
  framePadRight: number;
  framePadY: number;
  /** y offset (above the frame) of the delay-seconds label - in canvas coordinates, not the mover's. */
  delayLabelYOffset: number;
  /** Return spring - see SPRING_DEFAULT_GEOMETRY in shared/spring.ts, which every
   * valve's spring is drawn from so the symbol set shares one design. */
  springSpan: number;
  springSegLen: number;
  springZigW: number;
  springZigH: number;
}

export const TIME_DELAY_VALVE_DEFAULT_GEOMETRY: TimeDelayValveGeometry = {
  // -102: puts port 12 on the 10px grid (170 left of the canvas center) - see src/core/grid.ts.
  pilotPortX: -102,
  pilotBaseX: -14,
  pilotTipX: 0,
  pilotHalfHeight: 6,
  reservoirX: -26,
  reservoirW: 30,
  reservoirH: 14,
  reservoirTop: 42,
  flowControlX: -64,
  flowControlHalf: 20,
  bypassRise: 18,
  framePadLeft: 92,
  framePadRight: 40,
  framePadY: 4,
  delayLabelYOffset: -18,
  springSpan: SPRING_DEFAULT_GEOMETRY.springSpan,
  springSegLen: SPRING_DEFAULT_GEOMETRY.springSegLen,
  springZigW: SPRING_DEFAULT_GEOMETRY.springZigW,
  springZigH: SPRING_DEFAULT_GEOMETRY.springZigH,
};

function stroke(el: SVGElement, width = 2): SVGElement {
  el.setAttribute('stroke', '#111');
  el.setAttribute('stroke-width', String(width));
  el.setAttribute('fill', 'none');
  return el;
}

function seg(x1: number, y1: number, x2: number, y2: number, width = 2): SVGElement {
  return stroke(createSvgEl('line', { x1, y1, x2, y2 }), width);
}

/**
 * Draws the ISO 1219 time delay valve's pilot circuit, spring and frame into the mover: port 12
 * feeds the valve's air pilot through a one-way flow control valve - an adjustable throttle,
 * with a check valve in a bypass - and a small reservoir hanging off the pilot line. Everything
 * sits inside the dash-dot frame that marks the parts as one assembled unit. Coordinates are
 * local to the mover.
 *
 * Which way the check valve faces is what decides the timing. On-delay (`delayOn`): it lets the
 * pilot vent freely, so the reservoir fills slowly through the throttle (the delay) and empties
 * at once (instant reset). Off-delay: turned round, it fills the reservoir at once (instant
 * switch) and makes it empty slowly through the throttle (the delay).
 */
export function drawTimeDelayValveActuator(
  mover: SVGGElement,
  svg: SVGSVGElement,
  geo: TimeDelayValveGeometry,
): {
  port12: ReturnType<typeof createPort>;
  label12: SVGTextElement;
  setOffDelay(offDelay: boolean): void;
} {
  const cy = SLIDING_VALVE_H / 2;
  const parts = createSvgEl('g');

  // Frame first, so everything else draws over it.
  parts.appendChild(
    stroke(
      createSvgEl('rect', {
        x: -geo.framePadLeft,
        y: -geo.framePadY,
        width: geo.framePadLeft + SLIDING_VALVE_W + geo.framePadRight,
        height: SLIDING_VALVE_H + 2 * geo.framePadY,
        'stroke-dasharray': '10 3 2 3',
      }),
      1.2,
    ),
  );

  // Pilot line, port 12 -> flow control -> reservoir tee -> pilot triangle on the valve wall.
  const fcLeft = geo.flowControlX - geo.flowControlHalf;
  const fcRight = geo.flowControlX + geo.flowControlHalf;
  parts.append(
    pilotLine(geo.pilotPortX, cy, geo.pilotBaseX, cy),
    pilotTriangle(geo.pilotTipX, cy, 1, 0, geo.pilotTipX - geo.pilotBaseX, geo.pilotHalfHeight * 2),
  );

  // Throttle: two arcs pinching the line, with the diagonal arrow that makes it adjustable.
  const tx = geo.flowControlX;
  parts.append(
    stroke(
      createSvgEl('path', { d: `M ${tx - 8} ${cy - 7} Q ${tx} ${cy + 1} ${tx + 8} ${cy - 7}` }),
    ),
    stroke(
      createSvgEl('path', { d: `M ${tx - 8} ${cy + 7} Q ${tx} ${cy - 1} ${tx + 8} ${cy + 7}` }),
    ),
    seg(tx - 11, cy + 11, tx + 8, cy - 8, 1.5),
    createSvgEl('path', {
      d: `M ${tx + 12} ${cy - 12} L ${tx + 3} ${cy - 9} L ${tx + 9} ${cy - 3} Z`,
      fill: '#111',
    }),
  );

  // Check valve in the bypass above: free flow back toward port 12 for an on-delay (reservoir
  // vents at once), free flow from it for an off-delay (reservoir fills at once). Both are drawn;
  // the valve's off-delay setting picks which one shows.
  const by = cy - geo.bypassRise;
  parts.append(seg(fcLeft, cy, fcLeft, by), seg(fcRight, by, fcRight, cy));
  const bypass = (delayOn: boolean): SVGGElement => {
    const group = createSvgEl('g') as SVGGElement;
    const check = drawBallCheckSymbol(group, tx, by, 'horizontal', delayOn ? -1 : 1, 0.45);
    const leftEnd = delayOn ? check.outPoint.x : check.inPoint.x;
    const rightEnd = delayOn ? check.inPoint.x : check.outPoint.x;
    group.append(seg(fcLeft, by, leftEnd, by), seg(rightEnd, by, fcRight, by));
    parts.appendChild(group);
    return group;
  };
  const onDelayCheck = bypass(true);
  const offDelayCheck = bypass(false);

  // Reservoir, hanging off the pilot line.
  parts.append(
    seg(geo.reservoirX, cy, geo.reservoirX, geo.reservoirTop),
    createSvgEl('rect', {
      x: geo.reservoirX - geo.reservoirW / 2,
      y: geo.reservoirTop,
      width: geo.reservoirW,
      height: geo.reservoirH,
      rx: geo.reservoirH / 2,
      fill: '#fff',
      stroke: '#111',
      'stroke-width': 2,
    }),
  );

  const label12 = createSvgEl('text', {
    x: geo.pilotPortX - 4,
    y: cy - 12,
    'text-anchor': 'middle',
    'font-size': 11,
  });
  label12.textContent = '12';
  parts.appendChild(label12);

  const spring = createSvgEl('g', { transform: `translate(${SLIDING_VALVE_W}, ${cy})` });
  addSpringZigzag(spring, 0, geo.springSpan, 0, 2, geo);

  const port12 = createPort(svg, '12', geo.pilotPortX, cy, 'H', {
    isPilot: true,
    pilotDir: -1,
  });
  // The frame goes behind the valve body (already in the mover); the rest on top.
  const frame = parts.firstElementChild as SVGElement;
  mover.insertBefore(frame, mover.firstChild);
  mover.append(parts, port12.el, spring);
  function setOffDelay(offDelay: boolean): void {
    onDelayCheck.style.display = offDelay ? 'none' : '';
    offDelayCheck.style.display = offDelay ? '' : 'none';
  }
  setOffDelay(false);
  return { port12, label12, setOffDelay };
}

/**
 * Pneumatic time delay valve: a spring-return 3/2 valve whose air pilot is fed from port 12
 * through a throttle and a small reservoir (see drawTimeDelayValveActuator). Port 12 must stay
 * pressurized continuously for `delaySec` before the valve switches; it resets immediately
 * (spring return) the instant the pilot depressurizes.
 *
 * Normally closed (the default) it's an on-delay: 2 comes on `delaySec` after 12 does. Normally
 * open it's the reverse: 2 is on at once and goes off after `delaySec` - with 1 and 12 fed from
 * the same signal, that turns a held signal into a pulse of that length. Set to off-delay, the
 * valve switches the moment 12 is pressurized and holds switched for `delaySec` after 12 goes
 * away (2 on, or with normally open, off). Both are settings of the one valve (`normallyOpen`,
 * `offDelay`), ticked in the inspector.
 */
export function createTimeDelayValve(compLayer: HTMLElement, x: number, y: number): Component {
  const geo = TIME_DELAY_VALVE_DEFAULT_GEOMETRY;
  let offDelay = false;
  const shell = buildComponentShell(
    compLayer,
    TIME_DELAY_VALVE_TYPE,
    x,
    y,
    SVG_W,
    SVG_H,
    defaultName(false, false),
    {
      x: GEOMETRY.offsetX - geo.framePadLeft,
      y: GEOMETRY.offsetY - geo.framePadY,
      w: geo.framePadLeft + SLIDING_VALVE_W + geo.framePadRight,
      h: SLIDING_VALVE_H + 2 * geo.framePadY,
    },
  );
  const valve = buildSlidingValve32Body(shell.svg, `arrow-delay-${uid()}`, GEOMETRY);
  shell.followFrame(valve.mover, valve.rest.x, valve.rest.y);
  const { port12, label12, setOffDelay } = drawTimeDelayValveActuator(valve.mover, shell.svg, geo);
  setOffDelay(offDelay);

  // Not part of the mover (doesn't slide) - positioned in canvas-absolute coordinates instead.
  const delayLabel = createSvgEl('text', {
    x: GEOMETRY.offsetX + SLIDING_VALVE_W / 2,
    y: GEOMETRY.offsetY + geo.delayLabelYOffset,
    'text-anchor': 'middle',
    'font-size': 11,
  });
  delayLabel.style.cursor = 'pointer';
  shell.svg.appendChild(delayLabel);

  const ports = { ...valve.ports, '12': port12 };

  let active = false;
  // Swaps the two cells so the valve passes 1 -> 2 at rest instead of blocking it, turning it
  // normally open - see pushButton32.ts, which this mirrors. Only the artwork and the rule
  // change: actuating still slides the mover the same way, so the actuator animates identically
  // either way round.
  let normallyOpen = false;

  /** True while 1 is connected through to 2, whichever combination of actuated and
   * normally-open produced it - both the symbol and the rule follow this one value. */
  function flowing(): boolean {
    return active !== normallyOpen;
  }
  let timer = 0;
  let delaySec = DEFAULT_DELAY_SEC;
  // Flow mode: pressure in the reservoir (absolute, Pa).
  let reservoir = P_ATM;

  /** Flow mode's reservoir, joined to port 12's line through the one-way flow control: slow
   * through the throttle one way, free through the check valve the other. On-delay: it fills
   * slowly (the delay) and empties at once (the reset); off-delay the other way round. */
  function flowDevice(): FlowDevice | null {
    if (appState.simulationMode !== 'flow') return null;
    const reference = offDelay ? EMPTY_REFERENCE : FILL_REFERENCE;
    const throttle = reference / Math.max(delaySec, 0.01);
    return {
      ports: ['12'],
      substep(h, netPressure) {
        const line = netPressure('12');
        const filling = line > reservoir;
        const slow = offDelay ? !filling : filling;
        const q = isoMassFlow(line, reservoir, slow ? throttle : CHECK_CONDUCTANCE);
        reservoir = Math.max(1, reservoir + (RT * q * h) / RESERVOIR_VOLUME);
        return { '12': q };
      },
    };
  }

  function updateLabel(): void {
    delayLabel.textContent = `${delaySec.toFixed(1)}s`;
  }
  updateLabel();

  const comp: Component = {
    id: uid(),
    type: TIME_DELAY_VALVE_TYPE,
    el: shell.el,
    x,
    y,
    svgW: SVG_W,
    svgH: SVG_H,
    gx: 0,
    gy: 0,
    ports,

    conductivityRule(): PortConnection[] {
      return flowing() ? [{ a: '2', b: '1' }] : [{ a: '2', b: '3' }];
    },

    step(dt: number, ctx: SimStepContext): void {
      if (ctx.flowMode) {
        // The reservoir does the timing (see flowDevice): switched once it's up to the
        // switching pressure, back once it's down to the release pressure - on- and off-delay
        // alike.
        const gauge = (reservoir - P_ATM) / BAR;
        if (gauge >= SWITCH_BAR) active = true;
        else if (gauge <= RELEASE_BAR) active = false;
        valve.setActive(active);
        return;
      }
      const signal = ctx.isPressurized('12');
      if (offDelay) {
        // Switches with the signal; holds for delaySec after it goes, and a signal back before
        // then restarts the wait.
        if (signal) {
          active = true;
          timer = 0;
        } else if (active) {
          timer += dt;
          if (timer >= delaySec) active = false;
        }
      } else if (signal) {
        timer += dt;
        if (timer >= delaySec) active = true;
      } else {
        timer = 0;
        active = false;
      }
      valve.setActive(active);
    },

    snapshot(): Record<string, unknown> {
      return {
        delaySec,
        normallyOpen,
        offDelay,
        showName: shell.getNameVisible(),
        customName: shell.getCustomName(),
        silencer3: valve.getSilencer(),
      };
    },
    restore(data: Record<string, unknown>): void {
      delaySec = data.delaySec as number;
      normallyOpen = Boolean(data.normallyOpen);
      offDelay = Boolean(data.offDelay);
      setOffDelay(offDelay);
      shell.setDefaultName(defaultName(offDelay, normallyOpen));
      shell.setNameVisible(Boolean(data.showName));
      shell.setCustomName((data.customName as string | null) ?? null);
      valve.setSilencer((data.silencer3 as SilencerOption) ?? 'silencer');
      updateLabel();
      valve.setSwapped(normallyOpen);
      // 12 connects 1 to 2, 10 shuts 1 off; the port's own key stays '12'.
      label12.textContent = normallyOpen ? '10' : '12';
      valve.setActive(active);
    },
    flowDevice,
    reset(): void {
      reservoir = P_ATM;
      active = false;
      timer = 0;
      valve.setActive(false);
    },

    setPos(nx: number, ny: number): void {
      comp.x = nx;
      comp.y = ny;
      shell.setPos(nx, ny);
    },
    getBounds: shell.getBounds,
    setSelected: shell.setSelected,
  };

  function promptDelay(): void {
    const answer = window.prompt('Delay in seconds:', String(delaySec));
    if (answer === null) return;
    const value = Number(answer);
    if (!Number.isFinite(value) || value < 0) return;
    delaySec = value;
    updateLabel();
  }
  delayLabel.addEventListener('click', (e) => {
    e.stopPropagation();
    promptDelay();
  });

  valve.setSwapped(normallyOpen);
  // 12 connects 1 to 2, 10 shuts 1 off; the port's own key stays '12'.
  label12.textContent = normallyOpen ? '10' : '12';
  valve.setActive(false);

  // The cutaway view: the valve, piloted from a reservoir filled through a throttle - the
  // longer the delay, the further the needle is screwed in.
  valve.enableCutaway(
    comp,
    'pilot',
    undefined,
    timerExtra(
      geo.pilotPortX,
      (ctx) => {
        if (!ctx) return 0;
        if (ctx.flowMode) return Math.max(0, (reservoir - P_ATM) / BAR);
        const full = Math.min(1, timer / Math.max(delaySec, 0.01));
        if (offDelay) return active ? 6 * (1 - (ctx.isPressurized('12') ? 0 : full)) : 0;
        return ctx.isPressurized('12') ? 6 * full : 0;
      },
      () => 1 / (1 + delaySec),
    ),
  );

  return comp;
}

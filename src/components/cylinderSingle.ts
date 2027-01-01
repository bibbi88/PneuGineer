import type { Component, Probe, SimStepContext, PortConnection } from '../core/types';
import { cylinderProbes } from './cylinderProbes';
import { CAM_DROP, drawCylinderCutaway } from './cutaway/cylinderCutaway';
import { showView } from './cutaway/style';
import { createSensorReaders } from './cutaway/sensorReaders';
import { followComponentView } from '../app/componentView';
import { defaultLosses, lossSpec, readLosses, rodForce } from './cylinderLosses';
import { uid } from '../core/ids';
import {
  buildComponentShell,
  createPort,
  createSvgEl,
  setAttrIfChanged,
} from './shared/svgHelpers';
import { nextCylinderLetter, isCylinderLetterInUse } from './shared/letters';
import { BASE_CYL_SPEED } from '../sim/constants';
import type { FlowDevice } from '../sim/flowNetwork';
import { criticalRatioOf, flowRatingOf } from '../sim/flowRatings';
import {
  P_ATM,
  stepSingleCylinder,
  toGaugeBar,
  toNormalLitresPerMinute,
  type SingleCylinderSpec,
  type SingleCylinderState,
} from '../sim/flowModel';
import { redrawAllConnections } from '../wires/connection';
import { appState } from '../app/AppState';
import { setSignalMotion } from '../sim/signals';
import { Modes } from '../app/modes';
import { drawSensorMarks, showSensorMarkStates } from './shared/sensorMarks';
import { DRAWN_STROKE_SHARE } from './shared/strokeDrawing';
import {
  isInSensorRange,
  defaultSensors,
  isValidSensorArray,
  relabelSensors,
  renameSensorKeyBindings,
  type CylinderSensor,
} from './shared/sensorPositions';
import {
  DEFAULT_BORE_DIAMETER_MM,
  DEFAULT_ROD_DIAMETER_MM,
  annularAreaMm2,
  boreAreaMm2,
  forceFromArea,
} from './shared/cylinderForce';

export const CYLINDER_SINGLE_TYPE = 'cylinderSingle';

export interface CylinderSingleGeometry {
  svgW: number;
  svgH: number;
  gx: number;
  gy: number;
  w: number;
  h: number;
  portMargin: number;
  capPortInset: number;
  rodPortInset: number;
  pistonWidth: number;
  pistonTravelStartInset: number;
  pistonTravelEndInset: number;
  pistonToRodGap: number;
  rodHeight: number;
  rodTipInset: number;
  rodTipWidth: number;
  rodTipHeight: number;
  /** Return spring: how many coils it has with room for them, and how far each zig reaches
   * either side of the center line. */
  springCoils: number;
  springAmplitude: number;
}

export const CYLINDER_SINGLE_DEFAULT_GEOMETRY: CylinderSingleGeometry = {
  svgW: 186,
  svgH: 84,
  gx: 8,
  gy: 8,
  w: 160,
  h: 56,
  // portMargin (8, not the "natural" 6) and capPortInset/rodPortInset (15, not 12) are chosen
  // together so port A lands exactly on the 10px grid relative to this canvas's own center, in
  // both push and pull mode - see src/core/grid.ts.
  portMargin: 8,
  capPortInset: 15,
  rodPortInset: 15,
  pistonWidth: 6,
  pistonTravelStartInset: 10,
  pistonTravelEndInset: 20,
  pistonToRodGap: 6,
  rodHeight: 8,
  rodTipInset: 10,
  rodTipWidth: 10,
  rodTipHeight: 12,
  springCoils: 6,
  springAmplitude: 18,
};

/** Piston and rod: outlines, as ISO 1219-1 draws them. The rod runs to the end of its tip
 * (rodTipWidth - where the sensors read it, and the cutaway's rod end). */
const OUTLINE = { fill: '#fff', stroke: '#111', 'stroke-width': 1.6 };

/** Piston/rod/tip x-layout for a given stroke position (0..1) - kept separate from the static
 * body draw so the live simulation can recompute it every frame without redrawing anything else. */
export function computeCylinderSinglePistonLayout(
  geo: CylinderSingleGeometry,
  pos: number,
): { px: number; rodX: number; rodWidth: number; tipX: number } {
  const travelStart = geo.pistonTravelStartInset;
  const travelEnd = geo.w - geo.pistonTravelEndInset;
  const px = travelStart + pos * DRAWN_STROKE_SHARE * (travelEnd - travelStart);
  const rodX = px + geo.pistonToRodGap;
  const tipX = px + (geo.w - geo.rodTipInset);
  return { px, rodX, rodWidth: Math.max(0, tipX + geo.rodTipWidth - rodX), tipX };
}

/** Closest, px, the spring's zigs get to one another before it drops a coil. */
const SPRING_MIN_PITCH = 4;

/**
 * The return spring's zigzag, from the piston to the end wall it pushes against - the rod end
 * in push mode (it pushes the piston back in), the cap end in pull mode (it pushes the rod
 * out) - so it compresses and stretches as the piston moves. Squeezed short (the piston at
 * its end), it keeps only as many coils as stay apart, so it reads as a tightly packed spring
 * rather than a solid block.
 */
export function cylinderSingleSpringPath(
  geo: CylinderSingleGeometry,
  pos: number,
  mode: 'push' | 'pull',
): string {
  const { px } = computeCylinderSinglePistonLayout(geo, pos);
  // From just off the piston face to just off the end wall, so the coils' ends read as seated.
  const [x0, x1] = mode === 'push' ? [px + geo.pistonWidth + 1, geo.w - 1] : [1, px - 1];
  const cy = geo.h / 2;
  const fitting = 2 * Math.floor((x1 - x0) / (2 * SPRING_MIN_PITCH));
  const zigs = Math.max(4, Math.min(geo.springCoils * 2, fitting));
  const step = (x1 - x0) / zigs;
  const parts = [`M ${x0} ${cy}`];
  for (let i = 0; i < zigs; i++) {
    const y = cy + (i % 2 === 0 ? -1 : 1) * geo.springAmplitude;
    // Each zig peaks halfway along its step; the last one comes back to the center line.
    parts.push(`L ${x0 + (i + 0.5) * step} ${y}`);
  }
  parts.push(`L ${x1} ${cy}`);
  return parts.join(' ');
}

export function drawCylinderSingleBody(
  g: SVGElement,
  geo: CylinderSingleGeometry,
): {
  piston: SVGRectElement;
  rod: SVGRectElement;
  spring: SVGPathElement;
  leadA: SVGLineElement;
  vent: SVGPathElement;
  capPortX: number;
  rodPortX: number;
} {
  const body = createSvgEl('rect', {
    x: 0,
    y: 0,
    width: geo.w,
    height: geo.h,
    fill: '#fff',
    stroke: '#111',
    'stroke-width': 2,
  });
  const layout = computeCylinderSinglePistonLayout(geo, 0);
  const piston = createSvgEl('rect', {
    x: layout.px,
    y: 0,
    width: geo.pistonWidth,
    height: geo.h,
    ...OUTLINE,
  });
  const rod = createSvgEl('rect', {
    x: layout.rodX,
    y: geo.h / 2 - geo.rodHeight / 2,
    width: layout.rodWidth,
    height: geo.rodHeight,
    ...OUTLINE,
  });

  // The return spring, drawn before the rod so its coils pass behind it - a spring around
  // the rod rather than one lying on top of it.
  const spring = createSvgEl('path', {
    d: cylinderSingleSpringPath(geo, 0, 'push'),
    fill: 'none',
    stroke: '#111',
    'stroke-width': 1.5,
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
  });

  const capPortX = geo.capPortInset;
  const rodPortX = geo.w - geo.rodPortInset;
  // Lead-in line reaching the exact port center (not just close to it), since a connected
  // port's own circle is hidden - any gap between the body and the port would otherwise show
  // up as a visible blank break in the wire. Repositioned in updatePortSide() when the port
  // moves between the cap and rod ends.
  const leadA = createSvgEl('line', {
    x1: capPortX,
    y1: geo.h,
    x2: capPortX,
    y2: geo.h + geo.portMargin,
    stroke: '#111',
    'stroke-width': 2,
  });
  // The spring side breathes to atmosphere: a small exhaust at the end without the port (moved
  // there in updatePortSide()).
  const vent = createSvgEl('path', {
    d: `M 0 ${geo.h} v 4 M -5 ${geo.h + 4} h 10 l -5 8 z`,
    transform: `translate(${rodPortX},0)`,
    fill: '#fff',
    stroke: '#111',
    'stroke-width': 1.5,
  });
  g.append(body, spring, piston, rod, leadA, vent);

  return { piston, rod, spring, leadA, vent, capPortX, rodPortX };
}

type CylinderMode = 'push' | 'pull';

/** Flow-mode defaults - see cylinderDouble.ts, which these match. */
const DEFAULT_STROKE_MM = 100;
const DEFAULT_MASS_KG = 1;
const DEFAULT_LOAD_N = 0;
/** Return spring, as a share of the air force at 6 bar: at rest, and fully compressed. */
const SPRING_AT_REST = 0.06;
const SPRING_COMPRESSED = 0.14;

/** A gauge pressure as shown beside the port - one decimal, and never "-0.0". */
function formatBar(bar: number): string {
  return `${(Math.abs(bar) < 0.05 ? 0 : bar).toFixed(1)} bar`;
}

export function createCylinderSingle(compLayer: HTMLElement, x: number, y: number): Component {
  const geo = CYLINDER_SINGLE_DEFAULT_GEOMETRY;
  let letter = nextCylinderLetter();
  const shell = buildComponentShell(compLayer, CYLINDER_SINGLE_TYPE, x, y, geo.svgW, geo.svgH, '', {
    x: geo.gx,
    y: geo.gy,
    w: geo.w,
    h: geo.h,
  });
  // Cylinders are what the sensor/contact names (A1, A0...) refer to, so show the name by
  // default; restore() still applies a saved project's own setting.
  shell.setNameVisible(true);

  const g = createSvgEl('g', { transform: `translate(${geo.gx},${geo.gy})` });
  const { piston, rod, spring, leadA, vent, capPortX, rodPortX } = drawCylinderSingleBody(g, geo);
  // The cutaway view (app/componentView.ts): the cylinder in section, its spring in one chamber.
  // (Its lead line to port A goes too: the cutaway's tube runs in instead.)
  const symbolArt = [...g.children];
  const cutaway = drawCylinderCutaway(
    geo.w,
    geo.h,
    { a: capPortX, b: null },
    { w: geo.rodTipWidth, h: geo.rodTipHeight },
    geo.portMargin,
  );
  g.appendChild(cutaway.el);
  followComponentView(shell.el, (view) =>
    view === 'cutaway' ? showView([cutaway.el], symbolArt) : showView(symbolArt, [cutaway.el]),
  );
  /** The air side's gauge pressure into the cutaway: the cap end pushing, the rod end pulling. */
  const cutawayAir = (bar: number, venting = false): void =>
    mode === 'push'
      ? cutaway.setAir(bar, 0, { cap: venting })
      : cutaway.setAir(0, bar, { rod: venting });
  shell.svg.appendChild(g);

  let mode: CylinderMode = 'push';
  const portACircle = createPort(g, 'A', capPortX, geo.h + geo.portMargin, 'V');

  const ports = { A: portACircle };

  let pos = 0;
  /** Where the piston was when the sensors last reported - which way it's moving since. */
  let motionFrom: number | null = null;
  function sensorMotion(): number {
    const d = motionFrom === null ? 0 : pos - motionFrom;
    motionFrom = pos;
    return Math.abs(d) > 1e-9 ? d : 0;
  }
  let normallyExtended = false;
  let sensors: CylinderSensor[] = defaultSensors(letter);
  let ventingNow = false;
  let fillingNow = false;
  let boreDiameter = DEFAULT_BORE_DIAMETER_MM;
  let rodDiameter = DEFAULT_ROD_DIAMETER_MM;
  let showForce = false;
  let strokeMm = DEFAULT_STROKE_MM;
  let massKg = DEFAULT_MASS_KG;
  let loadN = DEFAULT_LOAD_N;
  let losses = defaultLosses();
  // Flow mode's physical state (not saved - it starts from rest each run, like the logic
  // model's own state).
  let flow: SingleCylinderState = { p: P_ATM, x: 0, v: 0 };
  let flowStarted = false;
  let frameFlow = { q: 0, time: 0 };

  const pressureLabel = createSvgEl('text', {
    y: geo.h + geo.portMargin + 16,
    'font-size': 10,
    class: 'cylPressure',
  });
  pressureLabel.style.display = 'none';
  g.appendChild(pressureLabel);

  const forceLabelEl = document.createElement('div');
  forceLabelEl.className = 'forceLabel';
  forceLabelEl.style.display = 'none';
  shell.el.appendChild(forceLabelEl);

  // The sensors something reads, marked along the rod tip's travel (a0 at its in position, a1
  // out...). Redrawn when the sensors change and on any project change, since what reads them
  // is other components' business.
  const sensorMarks = createSvgEl('g', { class: 'sensorMarks' });
  g.appendChild(sensorMarks);
  // In the cutaway view, the roller valves (and limit switches) themselves, under the rod at
  // their sensors' positions (cutaway/sensorReaders.ts).
  const readers = createSensorReaders(geo.h / 2 + geo.rodTipHeight / 2 + CAM_DROP);
  cutaway.el.appendChild(readers.el);
  /** Which way the rod last moved, for the one-way rollers: +1 out, -1 in. */
  let readerDir = 0;
  let readerPos = 0;
  const tipCentreAt = (p: number): number =>
    computeCylinderSinglePistonLayout(geo, p).tipX + geo.rodTipWidth / 2;
  let showSensorMarks = true;
  function updateSensorMarks(): void {
    drawSensorMarks(
      sensorMarks,
      showSensorMarks ? sensors : [],
      tipCentreAt,
      geo.h / 2 - geo.rodTipHeight / 2,
    );
    readers.draw(sensors, tipCentreAt);
    readers.update(pos, readerDir);
  }
  appState.onChange(updateSensorMarks, shell.el);
  updateSensorMarks();
  appState.onModeChange(
    () => showSensorMarkStates(sensorMarks, sensors, pos, appState.mode !== Modes.STOP),
    shell.el,
  );

  function updateVisual(): void {
    showSensorMarkStates(sensorMarks, sensors, pos, appState.mode !== Modes.STOP);
    const layout = computeCylinderSinglePistonLayout(geo, pos);
    setAttrIfChanged(piston, 'x', String(layout.px));
    setAttrIfChanged(rod, 'x', String(layout.rodX));
    setAttrIfChanged(rod, 'width', String(layout.rodWidth));
    setAttrIfChanged(spring, 'd', cylinderSingleSpringPath(geo, pos, mode));
    cutaway.place(layout.px, layout.tipX);
    if (pos !== readerPos) readerDir = Math.sign(pos - readerPos);
    readerPos = pos;
    readers.update(pos, readerDir);
  }
  updateVisual();
  // Stopped: the air side back at atmospheric pressure.
  appState.onModeChange(() => {
    if (appState.mode === Modes.STOP) cutawayAir(0);
  }, shell.el);

  function updateLabel(): void {
    shell.setDefaultName(`Cylinder ${letter}`);
  }
  updateLabel();

  function updatePortSide(): void {
    const cx = mode === 'push' ? capPortX : rodPortX;
    portACircle.el.setAttribute('cx', String(cx));
    leadA.setAttribute('x1', String(cx));
    leadA.setAttribute('x2', String(cx));
    ports.A.cx = cx;
    vent.setAttribute('transform', `translate(${mode === 'push' ? rodPortX : capPortX},0)`);
    cutaway.setSingle(mode === 'push' ? 'rod' : 'cap', cx);
  }
  updatePortSide();

  function flowSpec(): SingleCylinderSpec {
    const bore = boreAreaMm2(boreDiameter) * 1e-6;
    const area = mode === 'push' ? bore : annularAreaMm2(boreDiameter, rodDiameter) * 1e-6;
    const stroke = Math.max(strokeMm, 1) / 1000;
    const fullForce = area * 6e5;
    return {
      area,
      airDirection: mode === 'push' ? 1 : -1,
      stroke,
      mass: Math.max(massKg, 0.05),
      load: loadN,
      deadVolume: bore * 0.01 + 1e-6,
      // Typical seal friction grows with the bore: a few percent of the force at 6 bar.
      ...lossSpec(losses, 0.03 * bore * 6e5 + 5),
      damping: 50,
      restX: normallyExtended ? stroke : 0,
      springPreload: SPRING_AT_REST * fullForce,
      springRate: ((SPRING_COMPRESSED - SPRING_AT_REST) * fullForce) / stroke,
    };
  }

  /** The cylinder's part in flow mode's network (sim/flowNetwork.ts): its air chamber is joined
   * to the line at port A through the port's fitting; the spring side is vented. */
  function flowDevice(): FlowDevice | null {
    if (appState.simulationMode !== 'flow') return null;
    const spec = flowSpec();
    if (!flowStarted) {
      flow = { p: P_ATM, x: pos * spec.stroke, v: 0 };
      flowStarted = true;
    }
    frameFlow = { q: 0, time: 0 };
    return {
      ports: ['A'],
      substep(h, netPressure) {
        const q = stepSingleCylinder(
          flow,
          spec,
          {
            kind: 'node',
            pressure: netPressure('A'),
            conductance: flowRatingOf(comp),
            b: criticalRatioOf(comp),
          },
          h,
        );
        frameFlow.q += q * h;
        frameFlow.time += h;
        return { A: q };
      },
    };
  }

  /** Flow mode's per-frame update, after the network has moved the piston. */
  function stepFlow(ctx: SimStepContext): void {
    const spec = flowSpec();
    pos = flow.x / spec.stroke;
    updateVisual();

    const TINY = 1e-6; // kg/s
    const q = frameFlow.time ? frameFlow.q / frameFlow.time : 0;
    fillingNow = q > TINY;
    ventingNow = q < -TINY;

    pressureLabel.setAttribute('x', String(ports.A.cx + 7));
    pressureLabel.textContent = formatBar(toGaugeBar(flow.p));
    pressureLabel.style.display = '';

    if (showForce) {
      forceLabelEl.textContent = `${rodForce(losses, (flow.p - P_ATM) * spec.area).toFixed(0)} N`;
      forceLabelEl.style.display = '';
    } else {
      forceLabelEl.style.display = 'none';
    }
    const motion = sensorMotion();
    for (const sensor of sensors) {
      ctx.emitSignal(sensor.label, isInSensorRange(pos, sensor));
      setSignalMotion(sensor.label, motion);
    }
  }

  function targetFor(pressurizedA: boolean): number {
    const restTarget = normallyExtended ? 1 : 0;
    return mode === 'push' ? (pressurizedA ? 1 : restTarget) : pressurizedA ? 0 : restTarget;
  }

  const comp: Component = {
    id: uid(),
    type: CYLINDER_SINGLE_TYPE,
    el: shell.el,
    x,
    y,
    svgW: geo.svgW,
    svgH: geo.svgH,
    gx: geo.gx,
    gy: geo.gy,
    ports,

    conductivityRule(): PortConnection[] {
      return [];
    },

    step(dt: number, ctx: SimStepContext): void {
      if (ctx.flowMode) {
        stepFlow(ctx);
        return;
      }
      flowStarted = false;
      pressureLabel.style.display = 'none';
      const pressurizedA = ctx.isPressurized('A');
      const target = targetFor(pressurizedA);
      // While air is coming in through A, only the supply side can restrict it (the spring side
      // vents to atmosphere directly, with no port or valve of its own). On the spring return
      // stroke, A is what the piston is now exhausting through - a flow control valve out that
      // way (a "meter-out" setup, the standard way to control cylinder speed) throttles the
      // return just as it would a driven stroke, and a shut-off exhaust (0) holds it.
      const multiplier =
        target === pos
          ? 0
          : pressurizedA
            ? ctx.flowMultiplierToNearestSource('A')
            : ctx.flowMultiplierToOpenExhaust('A');
      const moving = multiplier > 0;
      ventingNow = moving && !pressurizedA;
      fillingNow = moving && pressurizedA;

      if (target !== pos) {
        const dir = target > pos ? 1 : -1;
        const step = BASE_CYL_SPEED * multiplier * dt;
        pos += dir * Math.min(step, Math.abs(target - pos));
        pos = Math.max(0, Math.min(1, pos));
        updateVisual();
      }

      // Force keeps acting even once the piston has already reached the end of its stroke
      // (that's how clamping/pressing applications actually work), so this isn't gated on the
      // movement check above. Push mode ports air onto the full bore (cap end); pull mode's
      // port has moved to the rod end, so it only ever pushes against the smaller annular area.
      // The spring return stroke has no air force to report - it's not modeled with a rate.
      if (showForce) {
        // What port A is actually seeing, not the supply pressure - a regulator upstream lowers
        // the force this cylinder can develop.
        const drivePressure = ctx.pressureAt('A');
        const force = pressurizedA
          ? mode === 'push'
            ? forceFromArea(boreAreaMm2(boreDiameter), drivePressure)
            : forceFromArea(annularAreaMm2(boreDiameter, rodDiameter), drivePressure)
          : 0;
        forceLabelEl.textContent = `${rodForce(losses, force).toFixed(0)} N`;
        forceLabelEl.style.display = '';
      } else {
        forceLabelEl.style.display = 'none';
      }

      const motion = sensorMotion();
      for (const sensor of sensors) {
        ctx.emitSignal(sensor.label, isInSensorRange(pos, sensor));
        setSignalMotion(sensor.label, motion);
      }
    },

    snapshot(): Record<string, unknown> {
      return {
        pos,
        letter,
        mode,
        normallyExtended,
        sensors,
        showName: shell.getNameVisible(),
        customName: shell.getCustomName(),
        boreDiameter,
        rodDiameter,
        showForce,
        showSensorMarks,
        strokeMm,
        massKg,
        loadN,
        ...losses,
      };
    },
    restore(data: Record<string, unknown>): void {
      pos = data.pos as number;
      letter = data.letter as string;
      mode = data.mode as CylinderMode;
      normallyExtended = data.normallyExtended as boolean;
      sensors = isValidSensorArray(data.sensors) ? data.sensors : defaultSensors(letter);
      showSensorMarks = data.showSensorMarks !== false;
      updateSensorMarks();
      shell.setNameVisible(Boolean(data.showName));
      shell.setCustomName((data.customName as string | null) ?? null);
      boreDiameter = (data.boreDiameter as number) || DEFAULT_BORE_DIAMETER_MM;
      rodDiameter = (data.rodDiameter as number) || DEFAULT_ROD_DIAMETER_MM;
      showForce = Boolean(data.showForce);
      strokeMm = Number(data.strokeMm) || DEFAULT_STROKE_MM;
      massKg = Number(data.massKg) || DEFAULT_MASS_KG;
      loadN = Number.isFinite(Number(data.loadN)) ? Number(data.loadN) : DEFAULT_LOAD_N;
      losses = readLosses(data, losses);
      // The actual force value depends on live pressurization, only known during step() - this
      // just gets the checkbox's own on/off state to take effect immediately (showing 0 N until
      // the sim's next tick recomputes it) instead of waiting on that next tick to even appear.
      forceLabelEl.style.display = showForce ? '' : 'none';
      if (showForce) forceLabelEl.textContent = '0 N';
      updatePortSide();
      updateLabel();
      updateVisual();
    },
    reset(): void {
      pos = normallyExtended ? 1 : 0;
      motionFrom = null;
      ventingNow = false;
      fillingNow = false;
      flowStarted = false;
      pressureLabel.style.display = 'none';
      if (showForce) forceLabelEl.textContent = '0 N';
      updateVisual();
    },

    setPos(nx: number, ny: number): void {
      comp.x = nx;
      comp.y = ny;
      shell.setPos(nx, ny);
    },
    getBounds: shell.getBounds,
    setSelected: shell.setSelected,
    flowDevice,
    currentlyVenting: () => (ventingNow ? ['A'] : []),
    currentlyFilling: () => (fillingNow ? ['A'] : []),

    relabel(): void {
      const oldLetter = letter;
      letter = nextCylinderLetter();
      sensors = relabelSensors(sensors, oldLetter, letter).sensors;
      updateSensorMarks();
      updateLabel();
    },

    renameLabel(newValue: string): boolean {
      const trimmed = newValue.trim().toUpperCase();
      if (!/^[A-Z]$/.test(trimmed)) return false;
      if (trimmed !== letter && isCylinderLetterInUse(trimmed, comp.id)) return false;
      const oldLetter = letter;
      letter = trimmed;
      updateLabel();

      // Carry each auto-named sensor's label forward (A0 -> B0, etc.) and, since that's the
      // exact key a limit switch's "Sensor key" points at, update every switch bound to the old
      // label so it keeps working instead of silently going dead once nothing emits that name.
      const { sensors: renamedSensors, renames } = relabelSensors(sensors, oldLetter, trimmed);
      sensors = renamedSensors;
      updateSensorMarks();
      for (const r of renames) renameSensorKeyBindings(r.oldLabel, r.newLabel);
      appState.markDirty();
      return true;
    },

    setCylinderMode(newMode: 'push' | 'pull'): void {
      if (mode === newMode) return;
      mode = newMode;
      // A configuration change, not a live simulation event - the piston snaps straight to the
      // new mode's own default rest position instead of animating there on the next step.
      normallyExtended = newMode === 'pull';
      pos = normallyExtended ? 1 : 0;
      motionFrom = null;
      updatePortSide();
      updateLabel();
      updateVisual();
      redrawAllConnections();
      appState.markDirty();
    },
  };

  // What it measured, for the diagram recorder (components/cylinderProbes.ts) - after each
  // step, in either simulation model.
  let probeList: Probe[] = [];
  comp.probes = () => probeList;
  const stepModel = comp.step!;
  comp.step = (dt: number, ctx: SimStepContext): void => {
    const before = pos;
    stepModel(dt, ctx);
    const v = dt > 0 ? ((pos - before) * strokeMm) / 1000 / dt : 0;
    if (ctx.flowMode) {
      const spec = flowSpec();
      const t = frameFlow.time || 1;
      cutawayAir(toGaugeBar(flow.p), ventingNow);
      probeList = cylinderProbes({
        xMm: pos * strokeMm,
        v,
        pA: toGaugeBar(flow.p),
        force: spec.airDirection * rodForce(losses, (flow.p - P_ATM) * spec.area),
        airNlpm: toNormalLitresPerMinute(Math.max(0, frameFlow.q / t)),
        load: loadN,
      });
    } else {
      const pA = ctx.pressureAt('A');
      cutawayAir(pA, ventingNow);
      const area =
        mode === 'push' ? boreAreaMm2(boreDiameter) : annularAreaMm2(boreDiameter, rodDiameter);
      probeList = cylinderProbes({
        xMm: pos * strokeMm,
        v,
        pA,
        force: (mode === 'push' ? 1 : -1) * rodForce(losses, forceFromArea(area, pA)),
        airNlpm: Number.NaN,
        load: loadN,
      });
    }
  };

  return comp;
}

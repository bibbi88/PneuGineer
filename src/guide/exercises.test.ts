import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appState } from '../app/AppState';
import { Modes } from '../app/modes';
import { createComponent } from '../components/registry';
import type { Component } from '../core/types';
import { stepSimulation } from '../sim/engine';
import { flowPressureAt, resetFlowNetwork } from '../sim/flowNetwork';
import { portKey } from '../sim/pressure';
import { getSignal, resetSignals } from '../sim/signals';
import type { ViewportAdapter } from '../ui/viewport';
import { createConnection, initWires } from '../wires/connection';

/** The exercises in the guide's in-depth texts (details/more.ts) promise a result. Here the
 * circuits are built and run, so that the promise holds. */

const viewport: ViewportAdapter = {
  clientToWorld: (x, y) => ({ x, y }),
  applyTransform: () => {},
  getTransform: () => ({ scale: 1, tx: 0, ty: 0 }),
  setTransform: () => {},
  setGridVisible: () => {},
};

function add(type: string, settings: Record<string, unknown> = {}): Component {
  const layer = document.createElement('div');
  const c = createComponent(type, { compLayer: layer }, 0, 0);
  set(c, settings);
  appState.addComponent(c);
  return c;
}
function set(c: Component, settings: Record<string, unknown>): void {
  c.restore({ ...c.snapshot(), ...settings });
}
/** Joins the ports, given as [component, port], in one line. */
function join(...ports: Array<[Component, string]>): void {
  const [first, ...rest] = ports;
  for (const [c, port] of rest) {
    if (first) createConnection({ id: first[0].id, port: first[1] }, { id: c.id, port });
  }
}
function source(...ports: Array<[Component, string]>): void {
  join([add('source'), 'OUT'], ...ports);
}
function run(seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += 0.02) {
    stepSimulation(0.02);
    each?.();
  }
}
const pos = (c: Component): number => (c.snapshot() as { pos: number }).pos;
const press = (c: Component): void => set(c, { active: true });
const release = (c: Component): void => set(c, { active: false });
const bistable = { left: 'air', right: 'air' };

/** Runs until `done`, or fails after `limit` seconds; the time it took. */
function until(done: () => boolean, limit = 30): number {
  for (let t = 0; t < limit; t += 0.02) {
    if (done()) return t;
    stepSimulation(0.02);
  }
  throw new Error('did not happen in time');
}
const out = (c: Component) => (): boolean => pos(c) > 0.99;
const home = (c: Component) => (): boolean => pos(c) < 0.01;
/** The number of strokes out that are completed in `seconds`. */
function strokes(c: Component, seconds: number): number {
  let n = 0;
  let was = pos(c) > 0.98;
  run(seconds, () => {
    const is = pos(c) > 0.98;
    if (is && !was) n++;
    was = is;
  });
  return n;
}

beforeEach(() => {
  appState.components = [];
  appState.connections = [];
  appState.simulationMode = 'flow';
  appState.mode = Modes.PLAY;
  resetFlowNetwork();
  resetSignals();
  initWires(
    document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    viewport,
    document.createElement('div'),
  );
});
afterEach(() => {
  appState.simulationMode = 'logic';
  appState.mode = Modes.STOP;
});

// Whole circuits over many seconds of simulated time: slower than most, above all on a busy machine.
describe('exercises in the guide', { timeout: 30_000 }, () => {
  it('pilot: 1 bar on port 1 does not switch an internal pilot, but an external one works', () => {
    const reducer = add('pressureReducingValve', { outletPressure: 1 });
    const button = add('pushButton32');
    const valve = add('valve52Cfg', { left: 'air', right: 'spring', pilotSupply: 'internal' });
    const cyl = add('cylinderDouble');
    source([reducer, 'IN'], [button, '1']);
    join([reducer, 'OUT'], [valve, '1']);
    join([button, '2'], [valve, '14']);
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
    run(2);
    press(button);
    run(10);
    const inside = pos(cyl);
    set(valve, { pilotSupply: 'external' });
    source([valve, 'X']);
    until(out(cyl), 60);
    expect(inside).toBeLessThan(0.01);
  });

  it('push button: short presses are enough, and a held S1 blocks S2', () => {
    const s1 = add('pushButton32');
    const s2 = add('pushButton32');
    const valve = add('valve52Cfg', bistable);
    const cyl = add('cylinderDouble');
    source([s1, '1'], [s2, '1'], [valve, '1']);
    join([s1, '2'], [valve, '14']);
    join([s2, '2'], [valve, '12']);
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
    run(2);
    press(s1);
    run(0.5);
    release(s1);
    until(out(cyl));
    press(s2);
    run(0.5);
    release(s2);
    until(home(cyl));
    press(s1);
    until(out(cyl));
    press(s2);
    run(5);
    expect(pos(cyl)).toBeGreaterThan(0.99);
  });

  function backAndForth(): { button: Component; cyl: Component; valve: Component; a1: Component } {
    const button = add('pushButton32');
    const a0 = add('limitValve32', { sensorKey: 'A0' });
    const a1 = add('limitValve32', { sensorKey: 'A1' });
    const valve = add('valve52Cfg', bistable);
    const cyl = add('cylinderDouble');
    source([button, '1'], [a1, '1'], [valve, '1']);
    join([button, '2'], [a0, '1']);
    join([a0, '2'], [valve, '14']);
    join([a1, '2'], [valve, '12']);
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
    run(2);
    return { button, cyl, valve, a1 };
  }

  it('limit valve: one double stroke for a press, and more while the button is held', () => {
    const { button, cyl } = backAndForth();
    press(button);
    run(0.5);
    release(button);
    expect(strokes(cyl, 10)).toBe(1);
    expect(pos(cyl)).toBeLessThan(0.01);
    press(button);
    expect(strokes(cyl, 10)).toBeGreaterThan(1);
  });

  it('air-piloted 3/2 valve: start holds itself and stop lets go', () => {
    const start = add('pushButton32');
    const stop = add('pushButton32', { normallyOpen: true });
    const or = add('orValve');
    const valve = add('airValve32');
    const cyl = add('cylinderSingle');
    source([start, '1'], [valve, '1']);
    join([start, '2'], [or, 'A']);
    join([or, 'OUT'], [valve, '14']);
    join([valve, '2'], [cyl, 'A'], [stop, '1']);
    join([stop, '2'], [or, 'B']);
    run(1);
    press(start);
    run(1);
    release(start);
    run(10);
    const held = pos(cyl);
    press(stop);
    run(1);
    release(stop);
    until(home(cyl));
    run(3);
    expect(held).toBeGreaterThan(0.99);
    expect(pos(cyl)).toBeLessThan(0.01);
  });

  it.each([false, true])('5/2 valve: a held button, with pulse: %s', (pulse) => {
    const button = add('pushButton32');
    const a1 = add('limitValve32', { sensorKey: 'A1' });
    const valve = add('valve52Cfg', bistable);
    const cyl = add('cylinderDouble');
    source([button, '1'], [a1, '1'], [valve, '1']);
    if (pulse) {
      const timer = add('timeDelayValve', { normallyOpen: true, delaySec: 0.5 });
      join([button, '2'], [timer, '1'], [timer, '12']);
      join([timer, '2'], [valve, '14']);
    } else join([button, '2'], [valve, '14']);
    join([a1, '2'], [valve, '12']);
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
    run(2);
    press(button);
    until(out(cyl));
    run(15);
    if (pulse) expect(pos(cyl)).toBeLessThan(0.01);
    else expect(pos(cyl)).toBeGreaterThan(0.99);
  });

  it('counter: three double strokes for each start', () => {
    const start = add('pushButton32');
    const a0 = add('limitValve32', { sensorKey: 'A0' });
    const a1 = add('limitValve32', { sensorKey: 'A1' });
    const gate = add('airValve32');
    const memory = add('valve52Cfg', bistable);
    const counter = add('counter', { preset: 3 });
    const valve = add('valve52Cfg', bistable);
    const cyl = add('cylinderDouble');
    source([start, '1'], [a0, '1'], [a1, '1'], [memory, '1'], [counter, '1'], [valve, '1']);
    join([start, '2'], [memory, '14'], [counter, '10']);
    join([counter, '2'], [memory, '12']);
    join([memory, '4'], [gate, '14']);
    join([a0, '2'], [gate, '1']);
    join([gate, '2'], [valve, '14']);
    join([a1, '2'], [valve, '12'], [counter, '12']);
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
    run(2);
    for (let i = 0; i < 2; i++) {
      press(start);
      run(0.5);
      release(start);
      expect(strokes(cyl, 15)).toBe(3);
      expect(pos(cyl)).toBeLessThan(0.01);
    }
  });

  it('AND: with a0 in the condition the cylinder turns back when it leaves a0', () => {
    const start = add('pushButton32');
    const guard = add('pushButton32');
    const a0 = add('limitValve32', { sensorKey: 'A0' });
    const and1 = add('andValve');
    const and2 = add('andValve');
    const valve = add('valve52Cfg', { left: 'air', right: 'spring' });
    const cyl = add('cylinderDouble');
    source([start, '1'], [guard, '1'], [a0, '1'], [valve, '1']);
    join([start, '2'], [and1, 'A']);
    join([a0, '2'], [and1, 'B']);
    join([and1, 'OUT'], [and2, 'A']);
    join([guard, '2'], [and2, 'B']);
    join([and2, 'OUT'], [valve, '14']);
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
    run(2);
    press(start);
    run(3);
    const without = pos(cyl);
    press(guard);
    let max = 0;
    run(10, () => (max = Math.max(max, pos(cyl))));
    expect(without).toBeLessThan(0.01);
    expect(max).toBeGreaterThan(0.01);
    expect(max).toBeLessThan(0.9);
  });

  it.each(['orValve', 'junction'])('OR: starting through a %s', (type) => {
    const s1 = add('pushButton32');
    const s2 = add('pushButton32');
    const and = add('andValve');
    const a0 = add('limitValve32', { sensorKey: 'A0' });
    const a1 = add('limitValve32', { sensorKey: 'A1' });
    const valve = add('valve52Cfg', bistable);
    const cyl = add('cylinderDouble');
    source([s1, '1'], [s2, '1'], [a0, '1'], [a1, '1'], [valve, '1']);
    if (type === 'orValve') {
      const or = add('orValve');
      join([s1, '2'], [or, 'A']);
      join([s2, '2'], [or, 'B']);
      join([or, 'OUT'], [and, 'A']);
    } else join([s1, '2'], [s2, '2'], [and, 'A']);
    join([a0, '2'], [and, 'B']);
    join([and, 'OUT'], [valve, '14']);
    join([a1, '2'], [valve, '12']);
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
    run(2);
    press(s1);
    run(0.5);
    const signal = flowPressureAt(portKey(and.id, 'A')) ?? 0;
    release(s1);
    const n = strokes(cyl, 15);
    expect(n).toBe(1);
    if (type === 'orValve') expect(signal).toBeGreaterThan(5.9);
    else expect(signal).toBeLessThan(5);
  });

  it('time delay: the pressing time starts at a1', () => {
    const button = add('pushButton32');
    const a1 = add('limitValve32', { sensorKey: 'A1' });
    const timer = add('timeDelayValve', { delaySec: 2 });
    const valve = add('valve52Cfg', bistable);
    const cyl = add('cylinderDouble');
    source([button, '1'], [a1, '1'], [timer, '1'], [valve, '1']);
    join([button, '2'], [valve, '14']);
    join([a1, '2'], [timer, '12']);
    join([timer, '2'], [valve, '12']);
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
    run(2);
    press(button);
    run(0.5);
    release(button);
    until(() => pos(cyl) > 0.98);
    const time = until(() => pos(cyl) < 0.98);
    expect(time).toBeGreaterThan(1.8);
    expect(time).toBeLessThan(3.2);
  });

  it.each([
    ['none', 0],
    ['in', 10],
  ])('pressure sequence: B waits until A has clamped only with meter-in (%s)', (dir, flowPct) => {
    const button = add('valve52Cfg', { left: 'air', right: 'spring' });
    const start = add('pushButton32');
    const a = add('cylinderDouble');
    const b = add('cylinderDouble', { letter: 'B', sensors: [] });
    const seq = add('pressureSequenceValve', { setPressure: 3.7 });
    const valveB = add('valve52Cfg', { left: 'air', right: 'spring' });
    source([start, '1'], [button, '1'], [seq, '1'], [valveB, '1']);
    join([start, '2'], [button, '14']);
    if (dir === 'in') {
      const flow = add('oneWayFlowControlValve', { flowPct });
      join([button, '4'], [flow, 'OUT']);
      join([flow, 'IN'], [a, 'A'], [seq, '12']);
    } else join([button, '4'], [a, 'A'], [seq, '12']);
    join([button, '2'], [a, 'B']);
    join([seq, '2'], [valveB, '14']);
    join([valveB, '4'], [b, 'A']);
    join([valveB, '2'], [b, 'B']);
    run(3);
    press(start);
    until(() => pos(b) > 0.01, 60);
    if (dir === 'in') expect(pos(a)).toBeGreaterThan(0.99);
    else expect(pos(a)).toBeLessThan(0.5);
  });

  it.each([true, false])(
    'check valve: the circuit keeps its air (check valve: %s)',
    (withCheck) => {
      const network = add('pushButton32');
      const valve = add('valve52Cfg', { left: 'air', right: 'spring' });
      const start = add('pushButton32');
      const cyl = add('cylinderDouble');
      source([network, '1'], [start, '1']);
      if (withCheck) {
        const check = add('checkValve');
        join([network, '2'], [check, 'IN']);
        join([check, 'OUT'], [valve, '1']);
      } else join([network, '2'], [valve, '1']);
      join([start, '2'], [valve, '14']);
      join([valve, '4'], [cyl, 'A']);
      join([valve, '2'], [cyl, 'B']);
      press(network);
      press(start);
      until(out(cyl));
      run(5);
      release(network);
      run(10);
      const bar = flowPressureAt(portKey(cyl.id, 'A')) ?? 0;
      if (withCheck) expect(bar).toBeGreaterThan(5);
      else expect(bar).toBeLessThan(1);
    },
  );

  /** Times out and in of a cylinder on a 5/2 valve, with whatever `extra` puts in the circuit. */
  function strokeTimes(
    cylinder: Record<string, unknown>,
    extra: (valve: Component, cyl: Component) => void,
    limit = 60,
  ): { out: number; in: number } {
    const start = add('pushButton32');
    const valve = add('valve52Cfg', { left: 'air', right: 'spring' });
    const cyl = add('cylinderDouble', cylinder);
    source([start, '1'], [valve, '1']);
    join([start, '2'], [valve, '14']);
    extra(valve, cyl);
    run(3);
    press(start);
    const t = until(out(cyl), limit);
    run(3);
    release(start);
    return { out: t, in: until(home(cyl), limit) };
  }
  const plain = (valve: Component, cyl: Component): void => {
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
  };

  it('throttle: port 3 sets the speed out, port 5 the speed in', () => {
    const t = strokeTimes({}, (valve, cyl) => {
      plain(valve, cyl);
      join([valve, '3'], [add('throttleValve', { flowPct: 20 }), 'IN']);
      join([valve, '5'], [add('throttleValve', { flowPct: 50 }), 'IN']);
    });
    expect(t.out).toBeGreaterThan(t.in);
  });

  it('quick exhaust at the rod end shortens the stroke out', () => {
    const before = strokeTimes({ strokeMm: 200 }, plain);
    const after = strokeTimes({ strokeMm: 200, letter: 'B', sensors: [] }, (valve, cyl) => {
      const quick = add('quickExhaustValve');
      join([valve, '4'], [cyl, 'A']);
      join([valve, '2'], [quick, '1']);
      join([quick, '2'], [cyl, 'B']);
    });
    expect(after.out).toBeLessThan(before.out);
  });

  it('cylinder: 25 mm cannot lift 300 N, 32 mm can', () => {
    expect(() =>
      strokeTimes({ boreDiameter: 25, rodDiameter: 10, loadN: 300 }, plain, 20),
    ).toThrow();
    strokeTimes({ boreDiameter: 32, loadN: 300, letter: 'B', sensors: [] }, plain);
  });

  it('single-acting: a quick-exhaust valve shortens the return', () => {
    const time = (quick: boolean): number => {
      const button = add('pushButton32');
      const cyl = add('cylinderSingle', { letter: quick ? 'B' : 'A', sensors: [] });
      source([button, '1']);
      if (quick) {
        const valve = add('quickExhaustValve');
        join([button, '2'], [valve, '1']);
        join([valve, '2'], [cyl, 'A']);
      } else join([button, '2'], [cyl, 'A']);
      press(button);
      until(out(cyl));
      run(3);
      release(button);
      return until(home(cyl), 60);
    };
    const slow = time(false);
    const fast = time(true);
    expect(fast).toBeLessThan(slow);
  });

  it('reducer: 3 bar on the return works with a check valve beside it', () => {
    strokeTimes({}, (valve, cyl) => {
      const reducer = add('pressureReducingValve', { outletPressure: 3 });
      const check = add('checkValve');
      join([valve, '4'], [cyl, 'A']);
      join([valve, '2'], [reducer, 'IN'], [check, 'OUT']);
      join([reducer, 'OUT'], [cyl, 'B'], [check, 'IN']);
    });
  });

  it.each([
    ['closed', 0, 0.5, 0.8],
    ['exhaust', 0, 0.5, 0.8],
    ['pressure', 0, 0.99, 1],
    ['closed', 100, 0.5, 0.8],
    ['exhaust', 100, 0, 0.01],
    ['pressure', 100, 0, 0.01],
  ])('5/3 valve stopped half way, %s centre, load %s N', (centre, loadN, least, most) => {
    const s1 = add('pushButton32');
    const valve = add('valve53Cfg', { centre });
    const cyl = add('cylinderDouble', { strokeMm: 200, loadN });
    source([s1, '1'], [valve, '1']);
    join([s1, '2'], [valve, '14']);
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
    press(s1);
    until(() => pos(cyl) > 0.5);
    release(s1);
    run(20);
    expect(pos(cyl)).toBeGreaterThanOrEqual(least);
    expect(pos(cyl)).toBeLessThanOrEqual(most);
  });

  // ---------------------------------------------------------------- electrical
  function branch(...parts: Component[]): void {
    const plus = add('elecRailPlus');
    const zero = add('elecRailZero');
    const [first, ...rest] = parts;
    if (!first) return;
    join([plus, 'P'], [first, 'A']);
    let last = first;
    for (const part of rest) {
      join([last, 'B'], [part, 'A']);
      last = part;
    }
    join([last, 'B'], [zero, 'P']);
  }

  it('solenoid: self-holding that a1 breaks gives one double stroke', () => {
    const start = add('elecPushButton');
    const hold = add('elecContact', { key: 'K1' });
    const coil = add('elecCoil', { key: 'K1' });
    const a1 = add('elecContactNc', { key: 'A1' });
    const valve = add('valve52Solenoid', { key: 'Y1' });
    const cyl = add('cylinderDouble');
    branch(add('elecPushButtonNc'), start, a1, coil);
    join([start, 'A'], [hold, 'A']);
    join([start, 'B'], [hold, 'B']);
    branch(add('elecContact', { key: 'K1' }), add('elecSolenoid', { key: 'Y1' }));
    source([valve, '1']);
    join([valve, '4'], [cyl, 'A']);
    join([valve, '2'], [cyl, 'B']);
    run(2);
    const svg = start.el.querySelector('svg');
    svg?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    run(0.2);
    window.dispatchEvent(new MouseEvent('mouseup'));
    expect(getSignal('K1')).toBe(true);
    expect(strokes(cyl, 10)).toBe(1);
    expect(pos(cyl)).toBeLessThan(0.01);
  });

  it('one-way flow control: a pulling load speeds up all the way with meter-in, and is held even by meter-out', () => {
    /** Speed near the end of the stroke, relative to the middle. */
    const speedUp = (meterOut: boolean): number => {
      const start = add('pushButton32');
      const valve = add('valve52Cfg', { left: 'air', right: 'spring' });
      const flow = add('oneWayFlowControlValve', { flowPct: 15 });
      const cyl = add('cylinderDouble', { strokeMm: 200, loadN: -150, letter: 'Z', sensors: [] });
      source([start, '1'], [valve, '1']);
      join([start, '2'], [valve, '14']);
      if (meterOut) {
        join([valve, '4'], [cyl, 'A']);
        join([cyl, 'B'], [flow, 'OUT']);
        join([flow, 'IN'], [valve, '2']);
      } else {
        join([valve, '4'], [flow, 'OUT']);
        join([flow, 'IN'], [cyl, 'A']);
        join([valve, '2'], [cyl, 'B']);
      }
      run(3);
      press(start);
      const speedAt = (place: number): number => {
        until(() => pos(cyl) > place);
        const from = pos(cyl);
        run(0.02);
        return pos(cyl) - from;
      };
      const middle = speedAt(0.5);
      return speedAt(0.9) / middle;
    };
    expect(speedUp(false)).toBeGreaterThan(1.15);
    expect(speedUp(true)).toBeCloseTo(1, 1);
  });
});

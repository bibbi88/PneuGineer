import { beforeEach, describe, expect, it } from 'vitest';
import type { Component, Connection } from '../core/types';
import { appState } from '../app/AppState';
import { createValve52 } from '../components/valve52';
import { createPushButton32 } from '../components/pushButton32';
import { createAndValve } from '../components/andValve';
import { createSource } from '../components/source';
import { createThrottleValve } from '../components/throttleValve';
import { createCylinderDouble } from '../components/cylinderDouble';
import { createJunction } from '../components/junction';
import { createConnection, removeConnection, initWires, setWireDashed } from './connection';

const layer = (): HTMLElement => document.createElement('div');
const isDashed = (c: Connection): boolean => c.pathEl.classList.contains('dashed');

describe('control lines', () => {
  let valve: Component, button: Component, tee: Component;

  beforeEach(() => {
    appState.components = [];
    appState.connections = [];
    initWires(
      document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
      { clientToWorld: (x: number, y: number) => ({ x, y }) } as never,
      document.createElement('div'),
    );
    valve = createValve52(layer(), 300, 0);
    button = createPushButton32(layer(), 0, 0);
    tee = createJunction(layer(), 150, 0);
    for (const c of [valve, button, tee]) appState.addComponent(c);
  });

  const wire = (a: Component, ap: string, b: Component, bp: string): Connection =>
    createConnection({ id: a.id, port: ap }, { id: b.id, port: bp });

  it('dashes a wire into a pilot port, and not a working line', () => {
    expect(isDashed(wire(button, '2', valve, '14'))).toBe(true);
    expect(isDashed(wire(button, '1', valve, '1'))).toBe(false);
  });

  it('dashes the feed of a junction that only goes on to pilot ports', () => {
    const feed = wire(button, '2', tee, 'P');
    expect(isDashed(feed)).toBe(false);
    wire(tee, 'P', valve, '14');
    expect(isDashed(feed)).toBe(true);
    const working = wire(tee, 'P', valve, '1');
    expect(isDashed(feed)).toBe(false);
    removeConnection(working.id);
    expect(isDashed(feed)).toBe(true);
  });

  it('follows a signal back through an AND valve, but not into the valve that gives it', () => {
    const and = createAndValve(layer(), 150, 100);
    const source = createSource(layer(), 0, 200);
    appState.addComponent(and);
    appState.addComponent(source);
    const signal = wire(button, '2', and, 'A');
    const supply = wire(source, 'OUT', button, '1');
    expect(isDashed(signal)).toBe(false);
    const out = wire(and, 'OUT', valve, '14');
    expect([out, signal, supply].map(isDashed)).toEqual([true, true, false]);
  });

  it('keeps a flow control in a working line solid', () => {
    const throttle = createThrottleValve(layer(), 150, 100);
    const cylinder = createCylinderDouble(layer(), 0, 200);
    appState.addComponent(throttle);
    appState.addComponent(cylinder);
    const a = wire(valve, '4', throttle, 'IN');
    const b = wire(throttle, 'OUT', cylinder, 'A');
    expect([a, b].map(isDashed)).toEqual([false, false]);
  });

  it('can be made solid by hand, and dashed again', () => {
    const pilot = wire(button, '2', valve, '14');
    setWireDashed(pilot.id, false);
    expect(isDashed(pilot)).toBe(false);
    expect(pilot.solid).toBe(true);
    setWireDashed(pilot.id, true);
    expect(isDashed(pilot)).toBe(true);
    expect(pilot.solid).toBe(false);
  });
});

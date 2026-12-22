import { describe, expect, it } from 'vitest';
import type { Component } from '../core/types';
import { createValve52 } from './valve52';
import { createValve52Mono } from './valve52Mono';
import { createValve52Configurable, configFromLegacy } from './valve52Configurable';
import { createAirValve32 } from './airValve32';
import { createTimeDelayValve } from './timeDelayValve';
import { createPushButton32 } from './pushButton32';
import { createPressureSequenceValve } from './pressureSequenceValve';
import { createQuickExhaustValve } from './quickExhaustValve';
import { createOrValve } from './orValve';

const layer = (): HTMLElement => document.createElement('div');
const texts = (c: Component): string[] =>
  [...c.el.querySelectorAll('text')].map((t) => t.textContent ?? '').filter(Boolean);
const heads = (c: Component, end: 'start' | 'end'): number =>
  c.el.querySelectorAll(`line[marker-${end}]`).length;

describe('ISO 1219 symbols', () => {
  it('draws 5/2 flow paths one-way unless both-way arrows are chosen, and keeps the choice', () => {
    for (const create of [createValve52, createValve52Mono, createValve52Configurable]) {
      const valve = create(layer(), 0, 0);
      expect(heads(valve, 'end')).toBe(4);
      expect(heads(valve, 'start')).toBe(0);
      valve.restore({ ...valve.snapshot(), flowArrows: 'double' });
      expect(heads(valve, 'start')).toBe(4);

      const copy = create(layer(), 0, 0);
      copy.restore(valve.snapshot());
      expect(heads(copy, 'start')).toBe(4);
    }
  });

  it('carries the arrow choice over when a fixed 5/2 becomes a configurable one', () => {
    const valve = createValve52(layer(), 0, 0);
    valve.restore({ ...valve.snapshot(), flowArrows: 'double' });
    expect(configFromLegacy(valve.type, valve.snapshot())).toMatchObject({ flowArrows: 'double' });
  });

  it('numbers an air pilot by what it does: 12 opens the valve, 10 shuts it', () => {
    for (const create of [createAirValve32, createTimeDelayValve]) {
      const valve = create(layer(), 0, 0);
      const keys = Object.keys(valve.ports);
      expect(texts(valve)).toContain('12');
      valve.restore({ ...valve.snapshot(), normallyOpen: true });
      expect(texts(valve)).toContain('10');
      expect(texts(valve)).not.toContain('12');
      // Only the number: saved wires refer to the port by its key.
      expect(Object.keys(valve.ports)).toEqual(keys);
    }
  });

  it('draws a push button rounded, or as a general manual control', () => {
    const valve = createPushButton32(layer(), 0, 0);
    const rounded = (): boolean => valve.el.querySelector('path[d*="A 16 16"]') !== null;
    expect(rounded()).toBe(true);
    valve.restore({ ...valve.snapshot(), buttonHead: 'plain' });
    expect(rounded()).toBe(false);
    expect(valve.snapshot().buttonHead).toBe('plain');
  });

  it('shows the exhaust, the silencer or the open port, as set', () => {
    const valve = createPushButton32(layer(), 0, 0);
    const shown = (): string[] =>
      [...valve.el.querySelectorAll<SVGElement>('.silencerSymbol')]
        .filter((s) => s.style.display !== 'none')
        .flatMap((s) => [...s.querySelectorAll<SVGElement>('[data-end]')])
        .filter((e) => e.style.display !== 'none')
        .map((e) => e.dataset.end ?? '');
    expect(shown()).toEqual(['silencer']);
    valve.restore({ ...valve.snapshot(), silencer3: 'muffler' });
    expect(shown()).toEqual(['muffler']);
    expect(valve.ports['3']!.el.style.pointerEvents).toBe('none');
    valve.restore({ ...valve.snapshot(), silencer3: 'none' });
    expect(shown()).toEqual([]);
    expect(valve.ports['3']!.el.style.pointerEvents).toBe('');
  });

  it('holds the sequence valve’s arrow below its connections until the signal lifts it', () => {
    const valve = createPressureSequenceValve(layer(), 0, 0);
    const arrow = valve.el.querySelector('g[transform="translate(0,9)"]');
    expect(arrow).not.toBeNull();
    valve.step!(0.02, { isPressurized: () => true, pressureAt: () => 6 } as never);
    expect(arrow!.getAttribute('transform')).toBe('translate(0,0)');
  });

  it('numbers the quick exhaust valve, whose port 3 takes no wire', () => {
    const valve = createQuickExhaustValve(layer(), 0, 0);
    expect(texts(valve)).toEqual(expect.arrayContaining(['1', '2']));
    expect(valve.ports['3']!.el.style.pointerEvents).toBe('none');
  });

  it('numbers the OR valve’s inputs 1 and its outlet 2', () => {
    expect(texts(createOrValve(layer(), 0, 0)).sort()).toEqual(['1', '1', '2']);
  });
});

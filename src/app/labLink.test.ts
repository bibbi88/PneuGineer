import { describe, expect, it } from 'vitest';
import { electricalParts, isElectricalComponent } from './labLink';

describe('the Lab keeps out electrical circuits', () => {
  it('takes a purely pneumatic circuit', () => {
    const comps = ['source', 'valve52', 'cylinderDouble', 'limitValve32', 'counter', 'flowMeter'];
    expect(
      electricalParts({ comps: comps.map((type, id) => ({ id, type, x: 0, y: 0, data: {} })) }),
    ).toEqual([]);
  });

  it('names the electrical parts, each kind once', () => {
    const file = {
      comps: [
        { id: 1, type: 'elecCoil', x: 0, y: 0, data: {} },
        { id: 2, type: 'elecCoil', x: 0, y: 0, data: {} },
        { id: 3, type: 'valve52Solenoid', x: 0, y: 0, data: {} },
        { id: 4, type: 'plc', x: 0, y: 0, data: {} },
      ],
    };
    expect(electricalParts(file)).toHaveLength(3);
  });

  it('counts a configurable valve as electrical only with a solenoid end', () => {
    expect(isElectricalComponent('valve52Cfg', { left: 'button', right: 'spring' })).toBe(false);
    expect(isElectricalComponent('valve52Cfg', { left: 'solenoid', right: 'spring' })).toBe(true);
    expect(isElectricalComponent('valve53Cfg', { left: 'air', right: 'solenoid' })).toBe(true);
  });
});

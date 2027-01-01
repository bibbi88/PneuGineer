import { beforeEach, describe, expect, it } from 'vitest';
import { appState } from '../app/AppState';
import { createComponent, componentRegistry } from '../components/registry';
import type { Component } from '../core/types';
import { copySelection, initClipboard, pasteClipboardAt } from '../interaction/clipboard';
import { initValveActuatorSwap, swapComponentType } from '../interaction/valveActuatorSwap';
import { loadProject, projectSignature, serializeProject } from '../persistence/project';
import type { ViewportAdapter } from '../ui/viewport';
import { initPageFrame } from '../ui/pageFrame';
import { createConnection, initWires } from '../wires/connection';
import {
  addOwnRow,
  buildBom,
  describePart,
  editHoses,
  editRow,
  removeOwnRow,
  setOwnQty,
  setRowShown,
  type BomRow,
} from './bom';
import { emptyBom, inheritHose, readBom, readHose, readPart } from './partInfo';

const viewport: ViewportAdapter = {
  clientToWorld: (cx, cy) => ({ x: cx, y: cy }),
  applyTransform: () => {},
  getTransform: () => ({ scale: 1, tx: 0, ty: 0 }),
  setTransform: () => {},
  setGridVisible: () => {},
};
const ctx = { compLayer: document.createElement('div') };

function add(type: string, data: Record<string, unknown> = {}): Component {
  const comp = createComponent(type, ctx, 0, 0);
  comp.restore({ ...comp.snapshot(), ...data });
  appState.addComponent(comp);
  return comp;
}
const wire = (a: Component, pa: string, b: Component, pb: string) =>
  createConnection({ id: a.id, port: pa }, { id: b.id, port: pb });
const shown = (): BomRow[] => buildBom().filter((r) => r.shown);
const brief = (): string[] => shown().map((r) => `${r.pos} | ${r.qty} | ${r.description}`);
const find = (description: string): BomRow => {
  const row = buildBom().find((r) => r.description === description);
  if (!row) throw new Error(`no row ${description}: ${brief().join('; ')}`);
  return row;
};

beforeEach(() => {
  appState.components = [];
  appState.connections = [];
  appState.selectedComponents = new Set();
  appState.pageFrameSize = 'none';
  appState.bom = emptyBom();
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const workspace = document.createElement('div');
  initWires(svg, viewport, workspace);
  initClipboard(ctx, viewport, workspace);
  initValveActuatorSwap(ctx, viewport);
});

/** A cylinder on a 5/2 valve, supplied, with three hoses. */
function circuit() {
  const source = add('source');
  const valve = add('valve52');
  const cyl = add('cylinderDouble', { letter: 'A' });
  return {
    source,
    valve,
    cyl,
    hoses: [
      wire(source, 'OUT', valve, '1'),
      wire(valve, '4', cyl, 'A'),
      wire(valve, '2', cyl, 'B'),
    ],
  };
}

describe('the bill of materials', () => {
  it('lists the components, numbered, with supplies and notes left out', () => {
    circuit();
    add('textAnnotation');
    expect(brief()).toEqual([
      expect.stringMatching(/^1 \| 1 \| Cylinder \d+\/\d+ × \d+$/),
      '2 | 1 | 5/2 valve, air pilots',
      '3 | 3 | Hose',
    ]);
    const source = find('Pressure source');
    expect(source).toMatchObject({ shown: false, pos: null });
    setRowShown(source, true);
    expect(brief().at(-2)).toBe('3 | 1 | Pressure source');
  });

  it('describes every component there is', () => {
    for (const type of componentRegistry.keys()) {
      const text = describePart(add(type));
      expect(text, type).not.toMatch(/undefined|null|\[object/);
      expect(text, type).not.toBe('');
    }
  });

  it('puts identical articles in one row and splits them when one is given another code', () => {
    const a = add('andValve');
    add('andValve');
    expect(brief()).toEqual(['1 | 2 | AND valve']);
    a.part = readPart({ orderCode: 'X-1' });
    expect(shown().map((r) => [r.qty, r.orderCode])).toEqual([
      ['1', 'X-1'],
      ['1', ''],
    ]);
  });

  it('edits all parts of a row at once, and goes back to the automatic description', () => {
    const a = add('andValve');
    const b = add('andValve');
    editRow(find('AND valve'), { manufacturer: ' Maker ', description: 'Two-pressure valve' });
    expect(a.part).toEqual({ manufacturer: 'Maker', description: 'Two-pressure valve' });
    expect(b.part).toEqual(a.part);
    editRow(find('Two-pressure valve'), { description: '' });
    expect(brief()).toEqual(['1 | 2 | AND valve']);
  });

  it('counts a relay once: its contacts belong to it', () => {
    add('elecCoil', { key: 'K1' });
    add('elecContact', { key: 'K1' });
    add('elecContact', { key: 'B1' });
    expect(brief()).toEqual(['1 | 1 | Relay coil', '2 | 1 | Contact NO']);
  });
});

describe('hoses in the list', () => {
  it('have a row each once they have a length, or the total per kind', () => {
    const { hoses } = circuit();
    editHoses(hoses.slice(1), { size: '6/4', length: 0.8 });
    expect(brief().slice(2)).toEqual([
      '3 | 1 | Hose',
      '4 | 0.8 m | Hose 6/4 mm',
      '5 | 0.8 m | Hose 6/4 mm',
    ]);
    appState.bom.hoses = 'total';
    expect(brief().slice(2)).toEqual(['3 | 1 | Hose', '4 | 1.6 m | Hose 6/4 mm']);
  });

  it('are counted while only the size is known, and never mixed with those measured', () => {
    const { hoses } = circuit();
    editHoses(hoses, { size: '6/4' });
    expect(brief().at(-1)).toBe('3 | 3 | Hose 6/4 mm');
    appState.bom.hoses = 'total';
    editHoses([hoses[0]!], { length: 2 });
    expect(brief().slice(2)).toEqual(['3 | 2.0 m | Hose 6/4 mm', '4 | 2 | Hose 6/4 mm']);
  });

  it('can be hidden together, and electrical wires are none', () => {
    circuit();
    setRowShown(find('Hose'), false);
    expect(brief()).toHaveLength(2);
    wire(add('elecRailPlus'), Object.keys(add('elecRailPlus').ports)[0]!, add('elecCoil'), 'A1');
    expect(buildBom().filter((r) => r.source.kind === 'hoses')).toHaveLength(1);
  });

  it('keep size and make, not length, when cut in two', () => {
    const { hoses } = circuit();
    hoses[0]!.hose = { size: '8/6', length: 3, orderCode: 'T8' };
    inheritHose(hoses[0]!, hoses[1]!, hoses[2]!);
    expect(hoses[1]!.hose).toEqual({ size: '8/6', orderCode: 'T8' });
    expect(hoses[2]!.hose).toEqual({ size: '8/6', orderCode: 'T8' });
  });
});

describe('silencers and own rows', () => {
  it('counts silencers on ports nothing is connected to', () => {
    add('valve52', { silencer3: 'muffler', silencer5: 'muffler' });
    expect(brief().at(-1)).toBe('2 | 2 | Silencer');
    editRow(find('Silencer'), { orderCode: 'S-18' });
    expect(find('Silencer').orderCode).toBe('S-18');
  });

  it('adds, edits and removes rows of the user’s own', () => {
    addOwnRow();
    addOwnRow();
    editRow(buildBom()[0]!, { description: 'Fitting G1/8' });
    const row = buildBom()[0]!;
    if (row.source.kind !== 'own') throw new Error('not an own row');
    setOwnQty(row.source.row, 12);
    expect(brief()[0]).toBe('1 | 12 | Fitting G1/8');
    removeOwnRow(appState.bom.rows[1]!);
    expect(buildBom()).toHaveLength(1);
  });
});

describe('what is kept', () => {
  it('saves and loads it all, and nothing extra for a circuit without it', () => {
    const { valve, hoses } = circuit();
    const plain = JSON.stringify(serializeProject('p'));
    expect(plain).not.toMatch(/"(bom|hose|part)"/);
    const before = projectSignature(serializeProject('p'));

    valve.part = { manufacturer: 'Maker', orderCode: 'V52' };
    expect(projectSignature(serializeProject('p'))).not.toBe(before);
    hoses[1]!.hose = { size: '6/4', length: 0.8 };
    appState.bom = { show: true, hoses: 'total', rows: [{ qty: 4, description: 'Fitting' }] };
    const rows = brief();
    const file = JSON.parse(JSON.stringify(serializeProject('p')));
    appState.bom = emptyBom();
    loadProject(file, ctx, viewport);
    expect(brief()).toEqual(rows);
    expect(appState.bom.show).toBe(true);
    expect(find('5/2 valve, air pilots')).toMatchObject({
      manufacturer: 'Maker',
      orderCode: 'V52',
    });
  });

  it('reads damaged data as nothing rather than failing', () => {
    expect(readPart({ manufacturer: 5, orderCode: '  ' })).toBeUndefined();
    expect(readHose({ length: 'x', size: null })).toBeUndefined();
    expect(readHose({ length: -2 })).toBeUndefined();
    expect(readBom({ show: 'yes', rows: [null, { qty: -4 }] })).toEqual({
      show: false,
      hoses: 'each',
      rows: [{ qty: 1 }],
    });
  });

  it('follows a copy and a change of valve type', () => {
    const { valve, cyl, hoses } = circuit();
    valve.part = { orderCode: 'V52' };
    hoses[1]!.hose = { size: '6/4' };
    appState.selectedComponents = new Set([valve.id, cyl.id]);
    copySelection();
    pasteClipboardAt(500, 500);
    expect(appState.components.filter((c) => c.part?.orderCode === 'V52')).toHaveLength(2);
    expect(appState.connections.filter((c) => c.hose?.size === '6/4')).toHaveLength(2);
    swapComponentType(valve, 'valve52Mono');
    expect(appState.components.find((c) => c.type === 'valve52Mono')?.part?.orderCode).toBe('V52');
    expect(appState.connections.filter((c) => c.hose?.size === '6/4')).toHaveLength(2);
  });
});

describe('on the page frame', () => {
  const frame = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const texts = (): string[] =>
    [...frame.querySelectorAll('.pageFrameBom text')].map((t) => t.textContent ?? '');

  beforeEach(() => {
    appState.pageFrameSize = 'a4';
    const el = document.createElement('div');
    initPageFrame(frame, { getName: () => 'P' } as never, viewport, el);
  });

  it('is drawn when asked for, follows the diagram, and goes away again', () => {
    add('andValve');
    expect(texts()).toEqual([]);
    appState.bom.show = true;
    appState.markDirty();
    expect(texts()).toContain('AND valve');
    add('orValve');
    expect(texts()).toContain('OR valve');
    appState.bom.show = false;
    appState.markDirty();
    expect(texts()).toEqual([]);
  });

  it('says how many rows had no room', () => {
    appState.bom = {
      show: true,
      hoses: 'each',
      rows: Array.from({ length: 80 }, (_, i) => ({ qty: 1, description: `Part ${i + 1}` })),
    };
    appState.markDirty();
    const more = texts().find((t) => /^and \d+ more rows/.test(t));
    const listed = texts().filter((t) => t.startsWith('Part ')).length;
    expect(more).toBe(`and ${80 - listed} more rows – see the separate list`);
    const block = frame.querySelector('.pageFrameBom rect')!;
    expect(Number(block.getAttribute('y'))).toBeGreaterThan(
      Number(frame.querySelector('.pageFrameRect')!.getAttribute('y')),
    );
  });
});

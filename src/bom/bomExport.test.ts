import { beforeEach, describe, expect, it } from 'vitest';
import { appState } from '../app/AppState';
import { createComponent } from '../components/registry';
import type { Component } from '../core/types';
import { buildExportSvg } from '../persistence/exportImage';
import { svgToDxf } from '../persistence/exportDxf';
import { createConnection, initWires } from '../wires/connection';
import { bomIsCut } from '../ui/pageFrame';
import { bomPages } from './bomPages';
import { bomAsCsv, bomAsTable, usesDecimalComma } from './bomTable';
import { emptyBom, readBom, readPart, savedBom } from './partInfo';
import {
  drawBalloons,
  initBalloons,
  placeBalloons,
  renderBalloons,
  rowBalloon,
  setRowBalloon,
} from './balloons';
import { buildBom } from './bom';

const layer = document.createElement('div');
function add(type: string, x = 0, y = 0, data: Record<string, unknown> = {}): Component {
  const comp = createComponent(type, { compLayer: layer }, x, y);
  comp.restore({ ...comp.snapshot(), ...data });
  appState.addComponent(comp);
  return comp;
}
const svg = (): SVGSVGElement => document.createElementNS('http://www.w3.org/2000/svg', 'svg');

beforeEach(() => {
  appState.components = [];
  appState.connections = [];
  appState.pageFrameSize = 'none';
  appState.bom = emptyBom();
});

/** Which takes the list on a page frame, too. */
function showBalloons(): void {
  appState.pageFrameSize = 'a4';
  appState.bom.show = true;
  appState.bom.balloons = true;
}

describe('the list as CSV', () => {
  it('has a line per row shown, with what a spreadsheet needs quoted', () => {
    add('andValve', 0, 0, { customName: '1V2' });
    add('source');
    appState.bom.rows = [{ qty: 3, description: 'Plug; "blind", G1/8', note: 'spare' }];
    expect(bomAsTable({ separator: ';', decimal: ',' }).split('\r\n')).toEqual([
      'Pos;Qty;Unit;Description;Manufacturer;Order code;Note;In the diagram',
      '1;1;pcs;AND valve;;;;1V2',
      '2;3;pcs;"Plug; ""blind"", G1/8";;;spare;',
    ]);
  });

  it('writes lengths with the decimal sign asked for', () => {
    const row = {
      pos: 1,
      qty: '2.4 m',
      amount: 2.4,
      unit: 'm' as const,
      description: 'Hose 6/4 mm',
      defaultDescription: '',
      manufacturer: '',
      orderCode: '',
      note: '',
      shown: true,
      source: { kind: 'hoses' as const, items: [] },
    };
    expect(bomAsTable({ separator: ';', decimal: ',' }, [row])).toContain('1;2,4;m;Hose');
    expect(bomAsTable({ separator: ',', decimal: '.' }, [row])).toContain('1,2.4,m,Hose');
    expect(usesDecimalComma('sv-SE')).toBe(true);
    expect(usesDecimalComma('en-GB')).toBe(false);
  });

  it('keeps text from running as a formula, and marks the file as UTF-8', () => {
    appState.bom.rows = [{ qty: 1, description: '=1+1', orderCode: '-12' }];
    const csv = bomAsCsv({ separator: ';', decimal: ',' });
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain(";'=1+1;;-12;");
  });
});

describe('the list on sheets of its own', () => {
  const texts = (page: SVGSVGElement): string[] =>
    [...page.querySelectorAll('text')].map((t) => t.textContent ?? '');

  it('goes on to more sheets, each with the headings, and leaves nothing out', () => {
    appState.bom.rows = Array.from({ length: 100 }, (_, i) => ({
      qty: 1,
      description: `Part ${i + 1}`,
    }));
    const pages = bomPages('P');
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) {
      expect(texts(page)).toContain('Order code');
      for (const t of page.querySelectorAll('text')) {
        expect(Number(t.getAttribute('y'))).toBeLessThan(1047);
      }
    }
    const all = pages.flatMap(texts);
    for (let i = 1; i <= 100; i++) expect(all).toContain(`Part ${i}`);
    expect(all).toContain(`1 / ${pages.length}`);
  });

  it('breaks a long text rather than shortening it', () => {
    const code = 'X'.repeat(90);
    appState.bom.rows = [{ qty: 1, description: 'Part', orderCode: code }];
    const got = texts(bomPages('P')[0]!).filter((t) => /^X+$/.test(t));
    expect(got.length).toBeGreaterThan(1);
    expect(got.join('')).toBe(code);
  });

  it('knows when the page frame has no room for the whole list', () => {
    appState.bom.rows = [{ qty: 1, description: 'Part' }];
    appState.bom.show = true;
    expect(bomIsCut()).toBe(false);
    appState.pageFrameSize = 'a4';
    expect(bomIsCut()).toBe(false);
    appState.bom.rows = Array.from({ length: 80 }, () => ({ qty: 1 }));
    expect(bomIsCut()).toBe(true);
    appState.bom.show = false;
    expect(bomIsCut()).toBe(false);
  });
});

describe('balloons', () => {
  const numbers = () => placeBalloons().map((b) => [b.item.id, b.entries.map((e) => e.pos)]);
  const viewport = {
    clientToWorld: (x: number, y: number) => ({ x, y }),
    applyTransform: () => {},
    getTransform: () => ({ scale: 1, tx: 0, ty: 0 }),
    setTransform: () => {},
    setGridVisible: () => {},
  };

  it('are at what the list shows, silencers beside their valve', () => {
    const valve = add('valve52', 0, 0, { silencer3: 'muffler' });
    add('source', 300, 0);
    expect(numbers()).toEqual([[valve.id, [1, 2]]]);
    const [first, second] = buildBom().filter((r) => r.shown);
    setRowBalloon(first!, false);
    expect(rowBalloon(buildBom()[0]!)).toBe(false);
    expect(numbers()).toEqual([[valve.id, [2]]]);
    setRowBalloon(second!, false);
    expect(numbers()).toEqual([]);
    setRowBalloon(buildBom()[0]!, true);
    expect(numbers()).toEqual([[valve.id, [1]]]);
    // Back as its kind has it: nothing extra to save.
    expect(valve.part).toBeUndefined();
  });

  it('can be switched off for one of several alike', () => {
    const a = add('andValve');
    const b = add('andValve', 200, 0);
    a.part = { balloon: false };
    expect(rowBalloon(buildBom()[0]!)).toBe('some');
    expect(numbers()).toEqual([[b.id, [1]]]);
  });

  it('are on hoses only if asked for', () => {
    initWires(svg(), viewport, document.createElement('div'));
    const a = add('andValve');
    const b = add('andValve', 300, 0);
    const hose = createConnection({ id: a.id, port: 'OUT' }, { id: b.id, port: 'A' });
    const row = () => buildBom().find((r) => r.source.kind === 'hoses')!;
    expect(rowBalloon(row())).toBe(false);
    setRowBalloon(row(), true);
    expect(numbers()).toContainEqual([hose.id, [2]]);
  });

  it('keep clear of each other and of other symbols', () => {
    for (let i = 0; i < 4; i++) add('andValve', i * 110, 0);
    const at = placeBalloons().map((b) => ({
      x: (b.item as Component).x + b.dx,
      y: (b.item as Component).y + b.dy,
    }));
    at.forEach((a, i) =>
      at.slice(i + 1).forEach((b) => {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(22);
      }),
    );
  });

  it('can be dragged away, with a line to their part, and stay there', () => {
    const canvas = svg();
    initBalloons(canvas, viewport);
    const valve = add('andValve', 100, 100);
    showBalloons();
    renderBalloons();
    expect(canvas.querySelectorAll('line')).toHaveLength(0);
    const b = placeBalloons()[0]!;
    const fire = (el: EventTarget, type: string, x: number, y: number) =>
      el.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }));
    fire(canvas.querySelector('.balloon')!, 'mousedown', 0, 0);
    fire(window, 'mousemove', -80, -60);
    fire(window, 'mouseup', -80, -60);
    expect(valve.part?.balloonAt).toEqual([Math.round(b.dx - 80), Math.round(b.dy - 60)]);
    expect(canvas.querySelectorAll('line')).toHaveLength(1);
    // The whole diagram, as an export crops it, has room for it.
    const view = buildExportSvg(svg(), null, 'auto').getAttribute('viewBox')!.split(' ');
    expect(Number(view[0])).toBeLessThan(valve.x + b.dx - 80 - 11);
    expect(readPart(JSON.parse(JSON.stringify(valve.part)))).toEqual(valve.part);
  });

  it('are in exports only while switched on, on a layer of their own in DXF', () => {
    add('andValve');
    const count = (): number => {
      renderBalloons();
      return buildExportSvg(svg(), null, 'auto').querySelectorAll('.balloon circle').length;
    };
    expect(count()).toBe(0);
    showBalloons();
    expect(count()).toBe(1);
    expect(drawBalloons()).toHaveLength(1);
    expect(svgToDxf(buildExportSvg(svg(), null, 'auto'))).toContain('BALLOONS');
    appState.bom.show = false;
    expect(count()).toBe(0);
    appState.bom.show = true;
    expect(count()).toBe(1);
    appState.pageFrameSize = 'none';
    expect(count()).toBe(0);
    showBalloons();
    appState.bom.balloons = false;
    expect(count()).toBe(0);
  });

  it('are kept with the project', () => {
    expect(savedBom(emptyBom())).toBeUndefined();
    expect(readBom(savedBom({ ...emptyBom(), balloons: true })).balloons).toBe(true);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { appState } from '../app/AppState';
import { emptyBom, readBom, savedBom } from '../bom/partInfo';
import { bomRect, drawBomTable, placeAt, rowsLeftOut } from './bomSheet';
import type { Rect } from './sheetTable';

const sheet = { x: -900, y: -640, w: 1800, h: 1280, titleW: 320, titleH: 130 };
const right = 900;
const bottom = 640;
const rect = (): Rect => bomRect(sheet)!;
const moveTo = (x: number, y: number): Rect => {
  appState.bom.place = placeAt(sheet, { ...rect(), x, y });
  return rect();
};

beforeEach(() => {
  appState.bom = emptyBom();
  appState.bom.rows = Array.from({ length: 5 }, (_, i) => ({
    qty: 1,
    description: `Fitting ${i}`,
    orderCode: 'A long order code to have something to cut',
  }));
});

describe('the list on the sheet', () => {
  it('stands on the title block by itself, and there again when put back', () => {
    const r = rect();
    expect([r.x + r.w, r.y + r.h]).toEqual([right, bottom - 130]);
    moveTo(-200, -100);
    expect(rect().x).toBeCloseTo(-200, 0);
    moveTo(r.x + 5, r.y - 6);
    expect(appState.bom.place).toBeUndefined();
  });
  it('stays on the sheet, and off the title block', () => {
    expect(moveTo(-5000, -5000)).toMatchObject({ x: sheet.x, y: sheet.y });
    const r = moveTo(5000, 5000);
    expect(r.x + r.w).toBeLessThanOrEqual(right);
    expect(r.x + r.w <= right - 320 || r.y + r.h <= bottom - 130).toBe(true);
  });
  it('grows away from the corner it is put by, with its heading there', () => {
    const before = moveTo(-880, -600);
    appState.bom.rows = [...appState.bom.rows, { qty: 1, description: 'x' }];
    expect(rect()).toMatchObject({ x: before.x, y: before.y, h: before.h + 26 });
    const layer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    drawBomTable(layer, sheet);
    const y = (text: string): number =>
      Number(
        [...layer.querySelectorAll('text')].find((t) => t.textContent === text)!.getAttribute('y'),
      );
    expect(y('Pos')).toBeLessThan(y('Fitting 0'));
    appState.bom.place = undefined;
    layer.replaceChildren();
    drawBomTable(layer, sheet);
    expect(y('Pos')).toBeGreaterThan(y('Fitting 0'));
  });
  it('has the width given, within reason', () => {
    appState.bom.width = 900;
    expect(rect().w).toBeCloseTo(900);
    appState.bom.width = 1;
    expect(rect().w).toBeGreaterThan(250);
    appState.bom.width = 99999;
    expect(rect().w).toBeCloseTo(sheet.w);
  });
  it('has less room further from its edge', () => {
    appState.bom.rows = Array.from({ length: 30 }, () => ({ qty: 1, description: 'x' }));
    expect(rowsLeftOut(sheet)).toBe(0);
    appState.bom.place = { top: true, left: true, dx: 0, dy: 700 };
    expect(rowsLeftOut(sheet)).toBeGreaterThan(0);
    expect(rect().y + rect().h).toBeLessThanOrEqual(bottom);
  });
  it('is saved with its place and width', () => {
    Object.assign(appState.bom, { width: 700, place: { top: true, left: false, dx: 3, dy: 4 } });
    expect(readBom(JSON.parse(JSON.stringify(savedBom(appState.bom))))).toEqual(appState.bom);
    expect(readBom({ width: 'x', place: { dx: 1 } })).toEqual(emptyBom());
  });
});

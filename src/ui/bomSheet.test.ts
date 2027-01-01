import { beforeEach, describe, expect, it } from 'vitest';
import { appState } from '../app/AppState';
import { emptyBom, readBom, savedBom } from '../bom/partInfo';
import { bomRect, drawBomTable, placeAt, rowsLeftOut } from './bomSheet';
import {
  fitColumn,
  MIN_COLUMN,
  moveColumnSide,
  stretchColumns,
  type Rect,
  type TableBox,
} from './sheetTable';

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
  it('has columns set one by one, which the rest follow as in a spreadsheet', () => {
    moveTo(-880, -600);
    const before = bomRect(sheet)!;
    const w = (b: TableBox): number[] => b.columns.map((c) => Math.round(c.w));
    appState.bom.columns = moveColumnSide(sheet, before, 2, 50);
    const after = bomRect(sheet)!;
    expect(w(after)).toEqual(w(before).map((x, i) => (i === 2 ? x + 50 : x)));
    expect(after.w).toBeCloseTo(before.w + 50, 0);
    appState.bom.columns = moveColumnSide(sheet, after, 2, -5000);
    expect(w(bomRect(sheet)!)[2]).toBe(MIN_COLUMN);
    appState.bom.columns = fitColumn(after, 4);
    expect(bomRect(sheet)!.columns[4]!.w).toBeGreaterThanOrEqual(after.columns[4]!.fits - 1);
    appState.bom.columns = stretchColumns(after, 900);
    expect(rect().w).toBeCloseTo(900, 0);
    // A sheet too small for them.
    expect(bomRect({ ...sheet, w: 500 })!.w).toBeCloseTo(500, 0);
  });
  it('against the right edge, moves room between neighbours', () => {
    const before = bomRect(sheet)!;
    appState.bom.columns = moveColumnSide(sheet, before, 2, 40);
    const after = bomRect(sheet)!;
    expect(after.w).toBeCloseTo(before.w, 0);
    expect(after.columns[2]!.w).toBeCloseTo(before.columns[2]!.w + 40, 0);
    expect(after.columns[3]!.w).toBeCloseTo(before.columns[3]!.w - 40, 0);
  });
  it('is saved with its place and width', () => {
    Object.assign(appState.bom, {
      width: 700,
      place: { top: true, left: false, dx: 3, dy: 4 },
      columns: { Pos: 50, Description: 300 },
    });
    expect(readBom(JSON.parse(JSON.stringify(savedBom(appState.bom))))).toEqual(appState.bom);
    expect(readBom({ width: 'x', place: { dx: 1 }, columns: { Pos: 'x', Qty: -1 } })).toEqual(
      emptyBom(),
    );
  });
});

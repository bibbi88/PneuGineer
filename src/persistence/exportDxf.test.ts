import { beforeEach, describe, expect, it } from 'vitest';
import { appState } from '../app/AppState';
import { createValve52 } from '../components/valve52';
import { DXF_MM_PER_PX, dxfBytes, pathOutlines, svgToDxf, triangulate } from './exportDxf';
import { buildExportSvg } from './exportImage';

const NS = 'http://www.w3.org/2000/svg';

function svg(inner: string, box = '0 0 100 100'): SVGSVGElement {
  const host = document.createElement('div');
  host.innerHTML = `<svg xmlns="${NS}" viewBox="${box}">${inner}</svg>`;
  return host.firstElementChild as SVGSVGElement;
}

type Entity = { type: string; codes: Array<[number, string]> };

/** The file's entities, a polyline's vertices as entities of their own. */
function entities(dxf: string): Entity[] {
  const lines = dxf.trimEnd().split('\r\n');
  expect(lines.length % 2).toBe(0);
  const out: Entity[] = [];
  let on = false;
  for (let i = 0; i < lines.length; i += 2) {
    const [code, value] = [Number(lines[i]), lines[i + 1]!];
    if (code === 2 && value === 'ENTITIES') on = true;
    else if (on && code === 0) out.push({ type: value, codes: [] });
    else if (on) out[out.length - 1]!.codes.push([code, value]);
  }
  return out.filter((e) => !['SEQEND', 'ENDSEC', 'EOF'].includes(e.type));
}

const get = (e: Entity | undefined, code: number): string | undefined =>
  e?.codes.find(([c]) => c === code)?.[1];
/** A line's ends in px of a 100 px high picture, y down. */
const ends = (e: Entity): number[] =>
  [10, 20, 11, 21].map((c) => {
    const v = Number(get(e, c)) / DXF_MM_PER_PX;
    return Math.round(c >= 20 && c % 10 <= 1 && c > 19 ? 100 - v : v);
  });

describe('svgToDxf', () => {
  it('draws in mm, y up, following transforms', () => {
    const dxf = svgToDxf(
      svg('<g transform="translate(10,20) rotate(90)"><line x2="30" stroke="#111"/></g>'),
    );
    const [line] = entities(dxf);
    expect(line!.type).toBe('LINE');
    expect(ends(line!)).toEqual([10, 20, 10, 50]);
  });

  it('cuts away what a white shape hides, but not what only touches its edge', () => {
    const lines = entities(
      svgToDxf(
        svg(
          '<line x1="0" y1="50" x2="100" y2="50" stroke="#111"/>' +
            '<line x1="40" y1="30" x2="60" y2="30" stroke="#111"/>' +
            '<rect x="40" y="30" width="20" height="40" fill="#fff"/>',
        ),
      ),
    );
    expect(lines.map(ends)).toEqual([
      [0, 50, 40, 50],
      [60, 50, 100, 50],
      [40, 30, 60, 30],
    ]);
  });

  it('crops to the picture', () => {
    const lines = entities(
      svgToDxf(svg('<line x1="-50" y1="50" x2="150" y2="50" stroke="#111"/>')),
    );
    expect(lines.map(ends)).toEqual([[0, 50, 100, 50]]);
  });

  it('leaves out what is hidden, and the editor’s port dots', () => {
    const inner =
      '<g style="display: none"><line x2="9" stroke="#111"/></g><circle class="port" r="6" cx="50" cy="50"/>';
    expect(entities(svgToDxf(svg(inner)))).toEqual([]);
  });

  it('writes Swedish letters as Windows-1252 bytes, other characters by their code', () => {
    const [text] = entities(svgToDxf(svg('<text x="5" y="50">Å 5 – ≥ 6</text>')));
    expect(get(text, 1)).toBe('\u00c5 5 \u0096 \\U+2265 6');
    expect([...dxfBytes('\u00c5\u0096')]).toEqual([0xc5, 0x96]);
  });

  it('keeps text in a flipped part readable, from its other end', () => {
    const [text] = entities(
      svgToDxf(svg('<g transform="translate(100,0) scale(-1,1)"><text x="5" y="50">2</text></g>')),
    );
    expect(Number(get(text, 50))).toBeCloseTo(0);
    expect(get(text, 72)).toBe('2');
  });
});

describe('a circuit as DXF', () => {
  beforeEach(() => {
    appState.components = [];
  });

  it('draws a 5/2 valve’s arrowheads, exhausts and numbers', () => {
    appState.addComponent(createValve52(document.createElement('div'), 200, 150));
    const drawing = buildExportSvg(document.createElementNS(NS, 'svg'), null, 'auto');
    const all = entities(svgToDxf(drawing, 1, false));
    expect(all.filter((e) => e.type === 'SOLID')).toHaveLength(4);
    const texts = all.filter((e) => e.type === 'TEXT').map((e) => get(e, 1));
    expect(texts.sort()).toEqual(['1', '12', '14', '2', '3', '4', '5']);
  });

  it('puts wires on layers of their own, the control lines dashed', () => {
    const wire = (cls: string, y: number, dash = ''): string =>
      `<path class="${cls}" d="M 0 ${y} H 50" fill="none" stroke="#000" ${dash}/>`;
    const all = entities(
      svgToDxf(
        svg(
          wire('wire', 10) +
            wire('wire dashed', 20, 'stroke-dasharray="8 5"') +
            wire('wire wireElectrical', 30),
        ),
      ),
    );
    const on = (layer: string): Entity | undefined => all.find((e) => get(e, 8) === layer);
    expect(get(on('WORKING_LINES'), 6)).toBeUndefined();
    expect(get(on('CONTROL_LINES'), 6)).toMatch(/^DASHED/);
    expect(on('ELECTRICAL_LINES')).toBeDefined();
  });
});

describe('path geometry', () => {
  it('reads relative commands and runs an arc through its far side', () => {
    const [half] = pathOutlines('M 10 10 a 5 5 0 0 1 10 0 l 0 5 h-10z');
    expect(half!.closed).toBe(true);
    expect(Math.min(...half!.pts.map((p) => p.y))).toBeCloseTo(5, 1);
    expect(half!.pts[half!.pts.length - 1]).toEqual({ x: 10, y: 15 });
  });

  it('fills an outline that bends inwards without covering the notch', () => {
    const notch = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 5, y: 5 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    const area = triangulate(notch).reduce(
      (s, [a, b, c]) => s + Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2,
      0,
    );
    expect(area).toBeCloseTo(75);
  });
});

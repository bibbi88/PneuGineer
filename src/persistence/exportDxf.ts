/**
 * DXF export: the export svg (exportImage.ts's buildExportSvg) turned into CAD geometry, in mm.
 *
 * Written as DXF R12 - the version every CAD program reads. What the svg does with paint is done
 * with geometry instead: a white shape hides what is behind it on screen, so here the lines behind
 * it are cut away, and the lines come out as they look rather than as they are stacked.
 *
 * Everything is on a layer by what it is, so line weights and colours can be set per layer.
 */

/** mm per px at 100 %: the page frame's sheet comes out at its real size (A4: 1800 px, 297 mm). */
export const DXF_MM_PER_PX = 297 / 1800;

type Pt = { x: number; y: number };
/** [a, b, c, d, e, f], as svg's matrix(). */
type Matrix = [number, number, number, number, number, number];

const LAYERS = {
  WORKING_LINES: 7,
  CONTROL_LINES: 7,
  ELECTRICAL_LINES: 5,
  SYMBOLS: 7,
  TEXT: 7,
  PAGE_FRAME: 8,
  BALLOONS: 5,
} as const;
type Layer = keyof typeof LAYERS;

type Item =
  | { kind: 'poly'; layer: Layer; pts: Pt[]; closed: boolean; dash: number[] }
  | { kind: 'circle'; layer: Layer; c: Pt; r: number; dash: number[] }
  | { kind: 'dot'; layer: Layer; c: Pt; r: number }
  | { kind: 'solid'; layer: Layer; pts: Pt[] }
  | {
      kind: 'text';
      layer: Layer;
      at: Pt;
      text: string;
      height: number;
      /** Degrees, counterclockwise. */
      angle: number;
      anchor: 0 | 1 | 2;
      middle: boolean;
    };

/** Curves are drawn as short lines, off by at most this many px. */
const FLATNESS = 0.05;
/** Closer to a shape's edge than this counts as on it, which doesn't hide a line. */
const ON_EDGE = 0.05;
/** A capital's height as a share of the font size: DXF gives text the first, svg the second. */
const CAP_HEIGHT = 0.72;

// --- matrices -----------------------------------------------------------------------------------

const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m: Matrix, p: Pt): Pt => ({
  x: m[0] * p.x + m[2] * p.y + m[4],
  y: m[1] * p.x + m[3] * p.y + m[5],
});
const scaleOf = (m: Matrix): number => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

function parseTransform(value: string | null): Matrix {
  let m: Matrix = [1, 0, 0, 1, 0, 0];
  for (const [, name, args] of (value ?? '').matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const [a = 0, b, c, d = 0, e = 0, f = 0] = numbers(args ?? '');
    if (name === 'translate') m = multiply(m, [1, 0, 0, 1, a, b ?? 0]);
    else if (name === 'scale') m = multiply(m, [a, 0, 0, b ?? a, 0, 0]);
    else if (name === 'matrix') m = multiply(m, [a, b ?? 0, c ?? 0, d, e, f]);
    else if (name === 'rotate') {
      const r = (a * Math.PI) / 180;
      const [cx, cy] = [b ?? 0, c ?? 0];
      m = multiply(m, [1, 0, 0, 1, cx, cy]);
      m = multiply(m, [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]);
      m = multiply(m, [1, 0, 0, 1, -cx, -cy]);
    }
  }
  return m;
}

function numbers(s: string): number[] {
  return (s.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
}

// --- curves -------------------------------------------------------------------------------------

/** How many lines an arc of `sweep` radians and radius `r` (px) takes. */
function arcSteps(r: number, sweep: number): number {
  const step = 2 * Math.acos(Math.max(0, 1 - FLATNESS / Math.max(r, FLATNESS)));
  return Math.max(2, Math.ceil(Math.abs(sweep) / step));
}

function ellipsePoints(cx: number, cy: number, rx: number, ry: number, scale: number): Pt[] {
  const n = arcSteps(Math.max(rx, ry) * scale, 2 * Math.PI);
  return Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });
}

/** An svg path's arc command, from `p` to `q` (SVG 1.1, F.6.5), without its first point. */
function arcPoints(
  p: Pt,
  q: Pt,
  rxIn: number,
  ryIn: number,
  tilt: number,
  large: boolean,
  sweep: boolean,
  scale: number,
): Pt[] {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0 || (p.x === q.x && p.y === q.y)) return [q];
  const cos = Math.cos((tilt * Math.PI) / 180);
  const sin = Math.sin((tilt * Math.PI) / 180);
  const dx = (p.x - q.x) / 2;
  const dy = (p.y - q.y) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const grow = Math.sqrt((x1 / rx) ** 2 + (y1 / ry) ** 2);
  if (grow > 1) {
    rx *= grow;
    ry *= grow;
  }
  const den = (rx * y1) ** 2 + (ry * x1) ** 2;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * ry) ** 2 / den - 1));
  const cx1 = (k * rx * y1) / ry;
  const cy1 = (-k * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (p.x + q.x) / 2;
  const cy = sin * cx1 + cos * cy1 + (p.y + q.y) / 2;
  const from = Math.atan2((y1 - cy1) / ry, (x1 - cx1) / rx);
  let turn = Math.atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - from;
  if (sweep && turn < 0) turn += 2 * Math.PI;
  if (!sweep && turn > 0) turn -= 2 * Math.PI;
  const n = arcSteps(Math.max(rx, ry) * scale, turn);
  return Array.from({ length: n }, (_, i) => {
    if (i === n - 1) return q;
    const a = from + (turn * (i + 1)) / n;
    const ex = rx * Math.cos(a);
    const ey = ry * Math.sin(a);
    return { x: cx + cos * ex - sin * ey, y: cy + sin * ex + cos * ey };
  });
}

/** A curve's last control point. */
type Handle = { cubic: boolean; at: Pt };
type Outline = { pts: Pt[]; closed: boolean };

/** An svg path's outlines, curves drawn as short lines (`scale`: px per path unit). */
export function pathOutlines(d: string, scale = 1): Outline[] {
  const out: Outline[] = [];
  let cur: Outline | null = null;
  let p: Pt = { x: 0, y: 0 };
  let start: Pt = p;
  /** The last curve's second control point, which S and T mirror. */
  let handle: Handle | null = null;

  const add = (...pts: Pt[]): void => {
    if (!cur) out.push((cur = { pts: [p], closed: false }));
    cur.pts.push(...pts);
    p = pts[pts.length - 1]!;
  };
  const curve = (c1: Pt, c2: Pt, q: Pt): void => {
    const from = p;
    const reach = [c1, c2, q].reduce((s, c) => s + Math.hypot(c.x - from.x, c.y - from.y), 0);
    const n = Math.max(6, Math.min(48, Math.ceil(Math.sqrt(reach * scale) * 2)));
    add(
      ...Array.from({ length: n }, (_, i) => {
        const t = (i + 1) / n;
        const u = 1 - t;
        const [a, b, c, e] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        return {
          x: a * from.x + b * c1.x + c * c2.x + e * q.x,
          y: a * from.y + b * c1.y + c * c2.y + e * q.y,
        };
      }),
    );
  };

  const SIZE: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 };
  for (const [, letter = '', args = ''] of d.matchAll(/([a-df-z])([^a-df-z]*)/gi)) {
    const type = letter.toUpperCase();
    if (type === 'Z') {
      if (cur) (cur as Outline).closed = true;
      cur = null;
      p = start;
      handle = null;
      continue;
    }
    const size = SIZE[type];
    if (!size) continue;
    // An arc's two flags are single digits, which may be run together with what follows.
    const v =
      type === 'A'
        ? numbers(args.replace(/((?:[^\s,]+[\s,]+){3})([01])[\s,]*([01])/g, '$1$2 $3 '))
        : numbers(args);
    for (let i = 0; i + size <= v.length; i += size) {
      const n = v.slice(i, i + size);
      const rel = letter !== type;
      const at = (k: number): Pt => ({
        x: n[k]! + (rel ? p.x : 0),
        y: n[k + 1]! + (rel ? p.y : 0),
      });
      const mirrored = (cubic: boolean): Pt =>
        handle && handle.cubic === cubic
          ? { x: 2 * p.x - handle.at.x, y: 2 * p.y - handle.at.y }
          : p;
      let next: Handle | null = null;
      if (type === 'M' && i === 0) {
        p = start = at(0);
        cur = null;
      } else if (type === 'M' || type === 'L') add(at(0));
      else if (type === 'H') add({ x: n[0]! + (rel ? p.x : 0), y: p.y });
      else if (type === 'V') add({ x: p.x, y: n[0]! + (rel ? p.y : 0) });
      else if (type === 'C' || type === 'S') {
        const [c1, c2, q] = type === 'C' ? [at(0), at(2), at(4)] : [mirrored(true), at(0), at(2)];
        next = { cubic: true, at: c2 };
        curve(c1, c2, q);
      } else if (type === 'Q' || type === 'T') {
        const [c, q] = type === 'Q' ? [at(0), at(2)] : [mirrored(false), at(0)];
        const third = (a: Pt): Pt => ({
          x: a.x + (2 / 3) * (c.x - a.x),
          y: a.y + (2 / 3) * (c.y - a.y),
        });
        next = { cubic: false, at: c };
        curve(third(p), third(q), q);
      } else {
        add(...arcPoints(p, at(5), n[0]!, n[1]!, n[2]!, n[3] === 1, n[4] === 1, scale));
      }
      handle = next;
    }
  }
  return out;
}

function rectOutline(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  scale: number,
): Outline {
  if (r <= 0) {
    const pts = [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ];
    return { pts, closed: true };
  }
  const k = Math.min(r, w / 2, h / 2);
  const arc = (dx: number, dy: number): string => `a ${k} ${k} 0 0 1 ${dx} ${dy}`;
  const d = `M ${x + k} ${y} H ${x + w - k} ${arc(k, k)} V ${y + h - k} ${arc(-k, k)} H ${x + k} ${arc(-k, -k)} V ${y + k} ${arc(k, -k)} Z`;
  return pathOutlines(d, scale)[0]!;
}

// --- hiding what is behind ----------------------------------------------------------------------

type Shape = { pts: Pt[]; minX: number; minY: number; maxX: number; maxY: number };

function shape(pts: Pt[]): Shape {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return {
    pts,
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

const apart = (a: Shape, b: Shape): boolean =>
  a.maxX <= b.minX || a.minX >= b.maxX || a.maxY <= b.minY || a.minY >= b.maxY;

function distanceTo(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** Where `p` is: 1 inside the shape, 0 on its edge, -1 outside. */
function where(s: Shape, p: Pt): -1 | 0 | 1 {
  let inside = false;
  for (let i = 0; i < s.pts.length; i++) {
    const a = s.pts[i]!;
    const b = s.pts[(i + 1) % s.pts.length]!;
    if (distanceTo(p, a, b) < ON_EDGE) return 0;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside ? 1 : -1;
}

/** The parts of a line that aren't on the `drop` side of the shape; null when all of it stays. */
function cut(line: Outline, s: Shape, drop: 'inside' | 'outside'): Outline[] | null {
  const pts = line.closed ? [...line.pts, line.pts[0]!] : line.pts;
  const runs: Pt[][] = [];
  let run: Pt[] | null = null;
  let whole = true;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const ts = [0, 1];
    for (let k = 0; k < s.pts.length; k++) {
      const c = s.pts[k]!;
      const d = s.pts[(k + 1) % s.pts.length]!;
      const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
      if (Math.abs(den) < 1e-12) continue;
      const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den;
      const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
      if (t > 0 && t < 1 && u >= -1e-9 && u <= 1 + 1e-9) ts.push(t);
    }
    ts.sort((x, y) => x - y);
    const along = (t: number): Pt => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
    for (let k = 0; k + 1 < ts.length; k++) {
      const [t0, t1] = [ts[k]!, ts[k + 1]!];
      if (t1 - t0 < 1e-9) continue;
      if (where(s, along((t0 + t1) / 2)) === (drop === 'inside' ? 1 : -1)) {
        run = null;
        whole = false;
        continue;
      }
      if (!run) runs.push((run = [along(t0)]));
      // A cut that removed nothing leaves no extra point behind.
      if (t0 > 0 && run.length > 1) run[run.length - 1] = along(t1);
      else run.push(along(t1));
    }
  }
  if (whole) return null;
  // A closed outline's last part runs on into its first.
  const [first, last] = [runs[0], runs[runs.length - 1]];
  if (line.closed && first && last && first !== last) {
    const [end, begin] = [last[last.length - 1]!, first[0]!];
    if (Math.hypot(end.x - begin.x, end.y - begin.y) < 1e-9) {
      runs[0] = [...last, ...first.slice(1)];
      runs.pop();
    }
  }
  return runs.map((r) => ({ pts: r, closed: false }));
}

function cutItem(item: Item, s: Shape, drop: 'inside' | 'outside'): Item[] {
  const gone = drop === 'inside' ? 1 : -1;
  if (item.kind === 'text') {
    // What a shape covers of a text can't be cut out of it: text stays, unless out of the picture.
    return drop === 'outside' && where(s, item.at) === gone ? [] : [item];
  }
  if (item.kind === 'dot') return where(s, item.c) === gone ? [] : [item];
  if (item.kind === 'solid') return item.pts.every((p) => where(s, p) === gone) ? [] : [item];

  const line: Outline =
    item.kind === 'circle'
      ? { pts: ellipsePoints(item.c.x, item.c.y, item.r, item.r, 1), closed: true }
      : { pts: item.pts, closed: item.closed };
  if (apart(shape(line.pts), s)) return drop === 'inside' ? [item] : [];
  const left = cut(line, s, drop);
  if (!left) return [item];
  return left.map((l) => ({ kind: 'poly', layer: item.layer, dash: item.dash, ...l }));
}

// --- reading the svg ----------------------------------------------------------------------------

type Style = Record<string, string>;
const INHERITED = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'font-size',
  'text-anchor',
  'dominant-baseline',
];

/** The rules of the export svg's own style sheet - flat ones only, in order. */
function readRules(svg: SVGSVGElement): Array<{ selector: string; set: Style }> {
  const css = svg.querySelector('style')?.textContent ?? '';
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector = '', body = '']) => ({
    selector: selector.trim(),
    set: declarations(body),
  }));
}

function declarations(body: string): Style {
  const set: Style = {};
  for (const part of body.split(';')) {
    const i = part.indexOf(':');
    if (i > 0) set[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return set;
}

/** How a fill comes out: hiding what is behind it, solid black, or not at all. */
function paint(fill: string): 'none' | 'cover' | 'solid' {
  const f = fill.trim().toLowerCase();
  if (f === 'none' || f === 'transparent') return 'none';
  const rgb = colour(f);
  if (rgb.a < 0.5) return 'none';
  return 0.3 * rgb.r + 0.59 * rgb.g + 0.11 * rgb.b < 90 ? 'solid' : 'cover';
}

function colour(f: string): { r: number; g: number; b: number; a: number } {
  if (f.startsWith('#')) {
    const h = f.length < 6 ? [...f.slice(1)].map((c) => c + c).join('') : f.slice(1);
    const v = (i: number): number => parseInt(h.slice(i, i + 2), 16);
    return { r: v(0), g: v(2), b: v(4), a: 1 };
  }
  if (f.startsWith('rgb')) {
    const [r = 0, g = 0, b = 0, a = 1] = numbers(f);
    return { r, g, b, a };
  }
  return f === 'white' ? { r: 255, g: 255, b: 255, a: 1 } : { r: 0, g: 0, b: 0, a: 1 };
}

const num = (el: Element, name: string): number => Number(el.getAttribute(name) ?? 0) || 0;

/** What the export svg draws, in px, with what is hidden cut away - and with `crop`, what is
 * outside the picture. */
function readItems(svg: SVGSVGElement, crop: boolean): Item[] {
  const rules = readRules(svg);
  let items: Item[] = [];

  const hideBehind = (pts: Pt[]): void => {
    if (pts.length < 3) return;
    const s = shape(pts);
    items = items.flatMap((item) => cutItem(item, s, 'inside'));
  };

  const styleOf = (el: Element, from: Style): Style => {
    const style: Style = { ...from };
    for (const name of INHERITED) {
      const v = el.getAttribute(name);
      if (v !== null) style[name] = v;
    }
    for (const rule of rules) if (el.matches(rule.selector)) Object.assign(style, rule.set);
    return Object.assign(style, declarations(el.getAttribute('style') ?? ''));
  };

  /** The arrowhead a line ends in, from its marker's own drawing. */
  const arrowhead = (url: string | null, tip: Pt, from: Pt, width: number, layer: Layer): void => {
    const id = /#([^)"']+)/.exec(url ?? '')?.[1];
    const marker = id ? [...svg.querySelectorAll('marker')].find((m) => m.id === id) : undefined;
    const d = marker?.querySelector('path')?.getAttribute('d');
    if (!marker || !d) return;
    const box = numbers(marker.getAttribute('viewBox') ?? '')[2];
    const k = box ? (num(marker, 'markerWidth') / box) * width : width;
    const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
    const [cos, sin] = [Math.cos(angle) * k, Math.sin(angle) * k];
    const m = multiply(
      [cos, sin, -sin, cos, tip.x, tip.y],
      [1, 0, 0, 1, -num(marker, 'refX'), -num(marker, 'refY')],
    );
    const pts = pathOutlines(d)[0]?.pts.map((p) => apply(m, p));
    if (pts) items.push({ kind: 'solid', layer, pts });
  };

  const draw = (el: Element, outlines: Outline[], m: Matrix, style: Style, layer: Layer): void => {
    const fill = paint(style.fill ?? '#000');
    const dashScale = scaleOf(m);
    const dash = numbers(style['stroke-dasharray'] ?? '').map((v) => v * dashScale);
    const stroked = paint(style.stroke ?? 'none') !== 'none';
    const placed = outlines.map((o) => ({ ...o, pts: o.pts.map((p) => apply(m, p)) }));
    for (const o of placed) {
      if (o.pts.length > 2 && fill === 'cover') hideBehind(o.pts);
      if (o.pts.length > 2 && fill === 'solid') items.push({ kind: 'solid', layer, pts: o.pts });
    }
    if (!stroked) return;
    const width = Number.parseFloat(style['stroke-width'] ?? '1') * dashScale;
    for (const o of placed) {
      if (o.pts.length < 2) continue;
      items.push({ kind: 'poly', layer, dash, ...o });
      const [a, b] = [o.pts[0]!, o.pts[1]!];
      const [y, z] = [o.pts[o.pts.length - 2]!, o.pts[o.pts.length - 1]!];
      arrowhead(el.getAttribute('marker-start'), a, b, width, layer);
      arrowhead(el.getAttribute('marker-end'), z, y, width, layer);
    }
  };

  const drawText = (el: Element, m: Matrix, style: Style, layer: Layer): void => {
    // A line of its own per tspan that is placed; otherwise the text as a whole.
    const spans = [...el.querySelectorAll('tspan')].filter(
      (t) => t.hasAttribute('x') || t.hasAttribute('y') || t.hasAttribute('dy'),
    );
    let y = num(el, 'y');
    for (const line of spans.length > 0 ? spans : [el]) {
      if (line !== el) {
        const dy = line.getAttribute('dy') ?? '0';
        const size = Number.parseFloat(style['font-size'] ?? '16');
        y = line.hasAttribute('y') ? num(line, 'y') : y;
        y += Number.parseFloat(dy) * (dy.endsWith('em') ? size : 1);
      }
      const text = (line.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const x = line.hasAttribute('x') ? num(line, 'x') : num(el, 'x');
      const size = Number.parseFloat(style['font-size'] ?? '16');
      const middle = /central|middle/.test(style['dominant-baseline'] ?? '');
      const anchors = { start: 0, middle: 1, end: 2 } as const;
      let anchor = anchors[(style['text-anchor'] ?? 'start') as keyof typeof anchors] ?? 0;
      // In a flipped part text is kept readable, so what was its left end is now its right.
      const flipped = m[0] * m[3] - m[1] * m[2] < 0;
      if (flipped && anchor !== 1) anchor = anchor === 0 ? 2 : 0;
      const sign = flipped ? -1 : 1;
      const at = apply(m, { x, y });
      // A white edge round a text breaks the lines it would run into.
      if (style.stroke && paint(style.stroke) === 'cover') {
        const w = text.length * size * 0.58;
        const left =
          x -
          [0, w / 2, w][anchors[(style['text-anchor'] ?? 'start') as keyof typeof anchors] ?? 0]!;
        const edge = 2;
        const box = rectOutline(
          left - edge,
          y - size * CAP_HEIGHT - edge,
          w + 2 * edge,
          size * CAP_HEIGHT + 2 * edge,
          0,
          1,
        );
        hideBehind(box.pts.map((p) => apply(m, p)));
      }
      items.push({
        kind: 'text',
        layer,
        at,
        text,
        height: size * CAP_HEIGHT * scaleOf(m),
        angle: (-Math.atan2(sign * m[1], sign * m[0]) * 180) / Math.PI,
        anchor,
        middle,
      });
    }
  };

  const layerOf = (el: Element, from: Layer): Layer => {
    const names = el.classList;
    if ([...names].some((n) => n.startsWith('pageFrame'))) return 'PAGE_FRAME';
    if (names.contains('balloons')) return 'BALLOONS';
    if (names.contains('wireElectrical')) return 'ELECTRICAL_LINES';
    if (names.contains('wire')) return names.contains('dashed') ? 'CONTROL_LINES' : 'WORKING_LINES';
    return from;
  };

  const visit = (el: Element, outer: Matrix, inherited: Style, from: Layer): void => {
    // Port dots are the editor's own, for wiring.
    if (el.classList.contains('port')) return;
    const style = styleOf(el, inherited);
    if (style.display === 'none' || style.visibility === 'hidden') return;
    const m = multiply(outer, parseTransform(el.getAttribute('transform')));
    const layer = layerOf(el, from);
    const scale = scaleOf(m);
    switch (el.tagName.toLowerCase()) {
      case 'svg':
      case 'g':
        for (const child of Array.from(el.children)) visit(child, m, style, layer);
        break;
      case 'line': {
        const pts = [
          { x: num(el, 'x1'), y: num(el, 'y1') },
          { x: num(el, 'x2'), y: num(el, 'y2') },
        ];
        draw(el, [{ pts, closed: false }], m, style, layer);
        break;
      }
      case 'rect': {
        const [w, h] = [num(el, 'width'), num(el, 'height')];
        if (w <= 0 || h <= 0) break;
        const r = num(el, 'rx') || num(el, 'ry');
        draw(el, [rectOutline(num(el, 'x'), num(el, 'y'), w, h, r, scale)], m, style, layer);
        break;
      }
      case 'polygon':
      case 'polyline': {
        const v = numbers(el.getAttribute('points') ?? '');
        const pts: Pt[] = [];
        for (let i = 0; i + 1 < v.length; i += 2) pts.push({ x: v[i]!, y: v[i + 1]! });
        draw(el, [{ pts, closed: el.tagName.toLowerCase() === 'polygon' }], m, style, layer);
        break;
      }
      case 'path':
        draw(el, pathOutlines(el.getAttribute('d') ?? '', scale), m, style, layer);
        break;
      case 'circle':
      case 'ellipse': {
        const rx = num(el, 'rx') || num(el, 'r');
        const ry = num(el, 'ry') || num(el, 'r');
        if (rx <= 0 || ry <= 0) break;
        const [cx, cy] = [num(el, 'cx'), num(el, 'cy')];
        const fill = paint(style.fill ?? '#000');
        const outline = { pts: ellipsePoints(cx, cy, rx, ry, scale), closed: true };
        const even = Math.abs(Math.hypot(m[0], m[1]) - Math.hypot(m[2], m[3])) < 1e-6;
        if (rx !== ry || !even) {
          draw(el, [outline], m, style, layer);
          break;
        }
        const c = apply(m, { x: cx, y: cy });
        if (fill === 'cover') hideBehind(outline.pts.map((p) => apply(m, p)));
        if (fill === 'solid') items.push({ kind: 'dot', layer, c, r: rx * scale });
        else if (paint(style.stroke ?? 'none') !== 'none') {
          const dash = numbers(style['stroke-dasharray'] ?? '').map((v) => v * scale);
          items.push({ kind: 'circle', layer, c, r: rx * scale, dash });
        }
        break;
      }
      case 'text':
        drawText(el, m, style, layer === 'SYMBOLS' ? 'TEXT' : layer);
        break;
      // Anything else (style, defs, a picture) has no lines to draw.
    }
  };
  for (const child of Array.from(svg.children)) visit(child, [1, 0, 0, 1, 0, 0], {}, 'SYMBOLS');

  if (!crop) return items;
  const [x = 0, y = 0, w = 0, h = 0] = numbers(svg.getAttribute('viewBox') ?? '');
  const picture = shape(rectOutline(x, y, w, h, 0, 1).pts);
  return items.flatMap((item) => cutItem(item, picture, 'outside'));
}

// --- writing the file ---------------------------------------------------------------------------

/** Triangles covering a simple outline, by cutting off its ears. */
export function triangulate(outline: Pt[]): Array<[Pt, Pt, Pt]> {
  const cross = (a: Pt, b: Pt, c: Pt): number =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const area = outline.reduce((s, p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    return s + p.x * q.y - q.x * p.y;
  }, 0);
  const pts = area < 0 ? [...outline].reverse() : [...outline];
  const out: Array<[Pt, Pt, Pt]> = [];
  while (pts.length > 2) {
    const n = pts.length;
    let found = -1;
    for (let i = 0; i < n && found < 0; i++) {
      const [a, b, c] = [pts[(i + n - 1) % n]!, pts[i]!, pts[(i + 1) % n]!];
      if (cross(a, b, c) <= 0) continue;
      const blocked = pts.some(
        (p) =>
          p !== a &&
          p !== b &&
          p !== c &&
          cross(a, b, p) > 0 &&
          cross(b, c, p) > 0 &&
          cross(c, a, p) > 0,
      );
      if (!blocked) found = i;
    }
    // Nothing left with an area: the rest lies on a line.
    if (found < 0) break;
    out.push([pts[(found + n - 1) % n]!, pts[found]!, pts[(found + 1) % n]!]);
    pts.splice(found, 1);
  }
  return out;
}

/** The Windows-1252 bytes of the typographic characters likely in a text. */
const CP1252: Record<string, number> = {
  '€': 0x80,
  '…': 0x85,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '–': 0x96,
  '—': 0x97,
};

/** Text as DXF R12 stores it: a character per Windows-1252 byte ($DWGCODEPAGE), and what that
 * hasn't got by its code. */
function dxfText(s: string): string {
  return s
    .replace(/%%/g, '%%%%%%')
    .replace(/\^/g, '^ ')
    .replace(/[^\x20-\x7e\xa0-\xff]/g, (c) => {
      const byte = CP1252[c];
      if (byte !== undefined) return String.fromCharCode(byte);
      return `\\U+${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
    });
}

/** A DXF file's bytes: one per character of svgToDxf's text. */
export function dxfBytes(dxf: string): Uint8Array {
  return Uint8Array.from(dxf, (c) => c.charCodeAt(0));
}

/** The export svg as a DXF file's text (saved by way of dxfBytes), `zoom` times its natural size (DXF_MM_PER_PX).
 * `crop`: only what is inside the svg's picture. */
export function svgToDxf(svg: SVGSVGElement, zoom = 1, crop = true): string {
  const items = readItems(svg, crop);
  const [minX = 0, minY = 0, width = 0, height = 0] = numbers(svg.getAttribute('viewBox') ?? '');
  const k = DXF_MM_PER_PX * zoom;
  const f = (v: number): string => String(Number(v.toFixed(4)) + 0);
  const X = (p: Pt): string => f((p.x - minX) * k);
  // DXF's y points up.
  const Y = (p: Pt): string => f((minY + height - p.y) * k);

  const out: string[] = [];
  /** Group code and value, alternating. */
  const put = (...pairs: Array<string | number>): void => {
    out.push(...pairs.map(String));
  };

  // A line type for each dash pattern used, lengths in mm.
  const types = new Map<string, { name: string; dash: number[] }>();
  const lineType = (dash: number[]): string => {
    if (dash.length === 0) return 'CONTINUOUS';
    const mm = (dash.length % 2 ? [...dash, ...dash] : dash).map((v) => Number(f(v * k)));
    const key = mm.join(' ');
    let type = types.get(key);
    if (!type) {
      const kind = mm.length > 2 ? 'CHAIN' : 'DASHED';
      type = { name: `${kind}${types.size + 1}`, dash: mm };
      types.set(key, type);
    }
    return type.name;
  };
  const typed = items.map((item) => ({ item, type: 'dash' in item ? lineType(item.dash) : '' }));

  const [w, h] = [f(width * k), f(height * k)];
  put(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$DWGCODEPAGE', 3, 'ANSI_1252');
  put(9, '$LTSCALE', 40, 1);
  put(9, '$EXTMIN', 10, 0, 20, 0, 30, 0, 9, '$EXTMAX', 10, w, 20, h, 30, 0);
  put(0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES');
  // The view it opens in: the whole drawing.
  put(0, 'TABLE', 2, 'VPORT', 70, 1, 0, 'VPORT', 2, '*ACTIVE', 70, 0, 10, 0, 20, 0, 11, 1, 21, 1);
  put(
    12,
    f((width * k) / 2),
    22,
    f((height * k) / 2),
    13,
    0,
    23,
    0,
    14,
    10,
    24,
    10,
    15,
    10,
    25,
    10,
  );
  put(16, 0, 26, 0, 36, 1, 17, 0, 27, 0, 37, 0, 40, f(Math.max(height, width / 1.6) * k * 1.05));
  put(41, 1.6, 42, 50, 43, 0, 44, 0, 50, 0, 51, 0, 71, 0, 72, 100, 73, 1, 74, 3, 75, 0, 76, 0);
  put(77, 0, 78, 0, 0, 'ENDTAB');
  put(0, 'TABLE', 2, 'LTYPE', 70, types.size + 1);
  put(0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0);
  for (const { name, dash } of types.values()) {
    const total = dash.reduce((a, b) => a + b, 0);
    put(0, 'LTYPE', 2, name, 70, 0, 3, name.replace(/\d+$/, ' line'), 72, 65);
    put(73, dash.length, 40, f(total));
    dash.forEach((v, i) => put(49, f(i % 2 ? -v : v)));
  }
  put(0, 'ENDTAB', 0, 'TABLE', 2, 'LAYER', 70, Object.keys(LAYERS).length + 1);
  for (const [name, col] of [['0', 7], ...Object.entries(LAYERS)]) {
    put(0, 'LAYER', 2, name!, 70, 0, 62, col!, 6, 'CONTINUOUS');
  }
  put(0, 'ENDTAB', 0, 'TABLE', 2, 'STYLE', 70, 1, 0, 'STYLE', 2, 'STANDARD', 70, 0, 40, 0, 41, 1);
  put(50, 0, 71, 0, 42, 2.5, 3, 'arial.ttf', 4, '', 0, 'ENDTAB', 0, 'ENDSEC');
  put(0, 'SECTION', 2, 'BLOCKS', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');

  for (const { item, type } of typed) {
    const start = (name: string): void => {
      put(0, name, 8, item.layer);
      if (type && type !== 'CONTINUOUS') put(6, type);
    };
    if (item.kind === 'circle') {
      start('CIRCLE');
      put(10, X(item.c), 20, Y(item.c), 30, 0, 40, f(item.r * k));
    } else if (item.kind === 'dot') {
      // A filled disc: a ring half its size, as wide as its radius.
      const r = item.r * k;
      start('POLYLINE');
      put(66, 1, 10, 0, 20, 0, 30, 0, 70, 1, 40, f(r), 41, f(r));
      for (const side of [-1, 1]) {
        put(0, 'VERTEX', 8, item.layer, 10, X({ x: item.c.x + (side * item.r) / 2, y: item.c.y }));
        put(20, Y(item.c), 30, 0, 40, f(r), 41, f(r), 42, 1);
      }
      put(0, 'SEQEND', 8, item.layer);
    } else if (item.kind === 'solid') {
      for (const [a, b, c] of triangulate(item.pts)) {
        start('SOLID');
        put(10, X(a), 20, Y(a), 30, 0, 11, X(b), 21, Y(b), 31, 0);
        put(12, X(c), 22, Y(c), 32, 0, 13, X(c), 23, Y(c), 33, 0);
      }
    } else if (item.kind === 'text') {
      start('TEXT');
      put(10, X(item.at), 20, Y(item.at), 30, 0, 40, f(item.height * k), 1, dxfText(item.text));
      put(50, f(item.angle), 7, 'STANDARD');
      if (item.anchor !== 0 || item.middle) {
        put(72, item.anchor, 11, X(item.at), 21, Y(item.at), 31, 0, 73, item.middle ? 2 : 0);
      }
    } else if (item.pts.length === 2 && !item.closed) {
      const [a, b] = [item.pts[0]!, item.pts[1]!];
      if (X(a) === X(b) && Y(a) === Y(b)) continue;
      start('LINE');
      put(10, X(a), 20, Y(a), 30, 0, 11, X(b), 21, Y(b), 31, 0);
    } else {
      start('POLYLINE');
      // 128: the dash pattern runs on round the corners.
      put(66, 1, 10, 0, 20, 0, 30, 0, 70, (item.closed ? 1 : 0) + (item.dash.length ? 128 : 0));
      for (const p of item.pts) put(0, 'VERTEX', 8, item.layer, 10, X(p), 20, Y(p), 30, 0);
      put(0, 'SEQEND', 8, item.layer);
    }
  }
  put(0, 'ENDSEC', 0, 'EOF');
  return out.join('\r\n') + '\r\n';
}

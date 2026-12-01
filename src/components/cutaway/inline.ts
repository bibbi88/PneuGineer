/**
 * The cutaway body shared by the in-line components - a block with a passage from IN (below) to
 * OUT (above), each half tinted by its pressure - for each component to put its own working part
 * in the middle of (a needle, a ball on its seat...).
 */
import { createSvgEl } from '../shared/svgHelpers';
import { AIR_EMPTY, EDGE, METAL, airColor, fill, rect } from './style';

export interface InlineBody {
  g: SVGGElement;
  midY: number;
  /** The passage's left and right walls. */
  left: number;
  right: number;
  bodyLeft: number;
  bodyRight: number;
  bodyTop: number;
  bodyBottom: number;
  setAir(pIn: number, pOut: number, ventIn?: boolean, ventOut?: boolean): void;
}

export function drawInlineBody(o: {
  portX: number;
  topY: number;
  bottomY: number;
  bodyTop: number;
  bodyBottom: number;
  halfW: number;
  passageW?: number;
  /** Extra body width on the right, for a second passage (a one-way flow control's check). */
  extendRight?: number;
}): InlineBody {
  const g = createSvgEl('g', { class: 'cutaway' });
  const line = (y1: number, y2: number): void => {
    g.appendChild(
      createSvgEl('line', {
        x1: o.portX,
        y1,
        x2: o.portX,
        y2,
        stroke: '#111',
        'stroke-width': 2,
      }),
    );
  };
  line(o.topY, o.bodyTop);
  line(o.bodyBottom, o.bottomY);
  const bodyLeft = o.portX - o.halfW;
  const bodyRight = o.portX + o.halfW + (o.extendRight ?? 0);
  rect(g, bodyLeft, o.bodyTop, bodyRight - bodyLeft, o.bodyBottom - o.bodyTop, METAL, {
    stroke: EDGE,
    'stroke-width': 1.5,
    rx: 3,
  });
  const pw = o.passageW ?? 10;
  const left = o.portX - pw / 2;
  const right = o.portX + pw / 2;
  const midY = (o.bodyTop + o.bodyBottom) / 2;
  const lower = rect(g, left, midY, pw, o.bodyBottom - midY, AIR_EMPTY, {
    stroke: EDGE,
    'stroke-width': 0.75,
  });
  const upper = rect(g, left, o.bodyTop, pw, midY - o.bodyTop, AIR_EMPTY, {
    stroke: EDGE,
    'stroke-width': 0.75,
  });
  return {
    g,
    midY,
    left,
    right,
    bodyLeft,
    bodyRight,
    bodyTop: o.bodyTop,
    bodyBottom: o.bodyBottom,
    setAir(pIn, pOut, ventIn = false, ventOut = false) {
      fill(lower, airColor(pIn, ventIn));
      fill(upper, airColor(pOut, ventOut));
    },
  };
}

/** An adjustable needle screwed in from the right across the passage at `y`, with its knob
 * outside the body: `open` 0 (shut) to 1 (fully open). */
export function drawNeedle(
  body: InlineBody,
  y: number,
  fromLeft = false,
): { set(open: number): void } {
  const knob = rect(
    body.g,
    fromLeft ? body.bodyLeft - 6 : body.bodyRight,
    y - 6,
    6,
    12,
    '#4b5563',
    {
      stroke: EDGE,
      'stroke-width': 1,
      rx: 1.5,
    },
  );
  void knob;
  const needle = createSvgEl('polygon', {
    points: '',
    fill: '#c3c9d1',
    stroke: EDGE,
    'stroke-width': 1,
  });
  body.g.appendChild(needle);
  const pw = body.right - body.left;
  return {
    set(open) {
      // The tip's point reaches across the passage as the needle closes it.
      const shut = 1 - Math.max(0, Math.min(1, open));
      if (fromLeft) {
        const tip = body.left + shut * pw;
        const shaftEnd = Math.min(tip - 4, body.left + 1);
        needle.setAttribute(
          'points',
          `${body.bodyLeft},${y - 3} ${shaftEnd},${y - 3} ${tip},${y} ${shaftEnd},${y + 3} ${body.bodyLeft},${y + 3}`,
        );
        return;
      }
      const tip = body.right - shut * pw;
      const shaftEnd = Math.max(tip + 4, body.right - 1);
      needle.setAttribute(
        'points',
        `${body.bodyRight},${y - 3} ${shaftEnd},${y - 3} ${tip},${y} ${shaftEnd},${y + 3} ${body.bodyRight},${y + 3}`,
      );
    },
  };
}

/** A ball held on its seat by a spring above it - a check valve letting air up (IN to OUT) only:
 * `lift` 0 (seated) to 1 (pushed off by the air from below). Seat at `y`. */
export function drawBallCheck(
  body: InlineBody,
  y: number,
  x = (body.left + body.right) / 2,
  r = 6,
): { set(lift: number): void } {
  const half = (body.right - body.left) / 2;
  // The seat: the passage narrows to a ring under the ball.
  rect(body.g, x - half, y, half - r * 0.55, 3, '#4b5563');
  rect(body.g, x + r * 0.55, y, half - r * 0.55, 3, '#4b5563');
  const spring = createSvgEl('polyline', {
    points: '',
    fill: 'none',
    stroke: EDGE,
    'stroke-width': 1,
  });
  const ball = createSvgEl('circle', {
    cx: x,
    cy: y - r + 1,
    r,
    fill: '#cfd5dc',
    stroke: EDGE,
    'stroke-width': 1.25,
  });
  body.g.append(spring, ball);
  const springTop = Math.max(body.bodyTop + 1, y - r * 2 - 14);
  return {
    set(lift) {
      const cy = y - r + 1 - Math.max(0, Math.min(1, lift)) * 5;
      ball.setAttribute('cy', cy.toFixed(2));
      const y0 = cy - r;
      const n = 6;
      const pts: string[] = [];
      for (let k = 0; k <= n; k++) {
        const yy = y0 + ((springTop - y0) * k) / n;
        const xx = k === 0 || k === n ? x : x + (k % 2 ? -1 : 1) * (half - 1.5);
        pts.push(`${xx.toFixed(1)},${yy.toFixed(1)}`);
      }
      spring.setAttribute('points', pts.join(' '));
    },
  };
}

/** A passage section tinted by its pressure - for bodies with more than the one passage. */
export function passage(
  body: InlineBody,
  x: number,
  y: number,
  w: number,
  h: number,
): { set(bar: number, venting?: boolean): void } {
  const r = rect(body.g, x, y, w, h, AIR_EMPTY, { stroke: EDGE, 'stroke-width': 0.75 });
  return { set: (bar, venting = false) => fill(r, airColor(bar, venting)) };
}

/**
 * A pressure regulator's working parts, for the in-line body: a poppet under a seat across the
 * passage, opened by a spring (set by the knob) acting through a diaphragm, and closed again by
 * the outlet pressure under that diaphragm - so it lets air through only while the outlet is
 * below the set pressure. Drawn on the right of the passage.
 */
export function drawRegulatorParts(body: InlineBody): {
  set(open: number, pOut: number, setBar: number): void;
} {
  const x = (body.left + body.right) / 2;
  const y = body.midY;
  const half = (body.right - body.left) / 2;
  rect(body.g, body.left, y - 1.5, half - 3, 3, '#4b5563');
  rect(body.g, x + 3, y - 1.5, half - 3, 3, '#4b5563');
  const poppet = createSvgEl('polygon', {
    points: '',
    fill: '#cfd5dc',
    stroke: EDGE,
    'stroke-width': 1,
  });
  body.g.appendChild(poppet);
  // The control chamber (outlet pressure under the diaphragm), joined to the outlet side.
  const cx = body.right + 6;
  const tap = passage(body, body.right, y - 12, 6, 4);
  const chamber = passage(body, cx, y - 16, body.bodyRight - cx - 3, 12);
  const diaphragm = createSvgEl('line', {
    x1: cx,
    y1: y - 16,
    x2: body.bodyRight - 3,
    y2: y - 16,
    stroke: '#1f2937',
    'stroke-width': 2.5,
  });
  const spring = createSvgEl('polyline', {
    points: '',
    fill: 'none',
    stroke: EDGE,
    'stroke-width': 1.25,
  });
  const knob = rect(body.g, cx + 2, body.bodyTop - 7, body.bodyRight - cx - 7, 7, '#4b5563', {
    stroke: EDGE,
    'stroke-width': 1,
    rx: 1.5,
  });
  void knob;
  body.g.append(diaphragm, spring);
  const sx0 = (cx + body.bodyRight - 3) / 2;
  return {
    set(open, pOut, setBar) {
      const o = Math.max(0, Math.min(1, open));
      const py = y + 1.5 + o * 4;
      poppet.setAttribute('points', `${x - 5},${py + 6} ${x},${py} ${x + 5},${py + 6}`);
      tap.set(pOut);
      chamber.set(pOut);
      // The diaphragm bows up as the outlet pressure nears the set pressure.
      const bow = Math.max(0, Math.min(1, pOut / Math.max(setBar, 0.1))) * 3;
      diaphragm.setAttribute('y1', String(y - 16 - bow));
      diaphragm.setAttribute('y2', String(y - 16 - bow));
      const top = body.bodyTop + 1;
      const bottom = y - 17 - bow;
      const n = 6;
      const pts: string[] = [];
      for (let k = 0; k <= n; k++) {
        const yy = top + ((bottom - top) * k) / n;
        const xx = k === 0 || k === n ? sx0 : sx0 + (k % 2 ? -4 : 4);
        pts.push(`${xx.toFixed(1)},${yy.toFixed(1)}`);
      }
      spring.setAttribute('points', pts.join(' '));
    },
  };
}

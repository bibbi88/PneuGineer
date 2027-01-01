import { createIcon } from './icons';

/**
 * A window that floats over the canvas without blocking it - the component guide, the tips - so
 * a circuit can be built or run while reading. It can be moved, resized from any edge and made
 * full size, and opens again where it was.
 */

const MIN_W = 340;
const MIN_H = 260;
/** Kept between the window and the edges of the browser window, px. */
const MARGIN = 8;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function clampRect(r: Rect): Rect {
  const maxW = Math.max(MIN_W, window.innerWidth - MARGIN * 2);
  const maxH = Math.max(MIN_H, window.innerHeight - MARGIN * 2);
  const w = Math.min(maxW, Math.max(MIN_W, r.w));
  const h = Math.min(maxH, Math.max(MIN_H, r.h));
  return {
    w,
    h,
    x: Math.max(MARGIN, Math.min(r.x, window.innerWidth - w - MARGIN)),
    y: Math.max(MARGIN, Math.min(r.y, window.innerHeight - h - MARGIN)),
  };
}

function centred(w: number, h: number): Rect {
  return clampRect({
    w,
    h,
    x: (window.innerWidth - w) / 2,
    y: (window.innerHeight - h) / 2,
  });
}

function loadRect(key: string): Rect | null {
  try {
    const r = JSON.parse(localStorage.getItem(key) ?? 'null') as Rect | null;
    if (r && [r.x, r.y, r.w, r.h].every(Number.isFinite)) return clampRect(r);
  } catch {
    // Nothing usable stored: the default.
  }
  return null;
}

function storeRect(key: string, r: Rect): void {
  try {
    localStorage.setItem(key, JSON.stringify(r));
  } catch {
    // Storage unavailable: the size still holds while the window is open.
  }
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

export interface FloatingWindowOptions {
  title: string;
  /** Where its place and size are remembered. */
  storageKey: string;
  width: number;
  height: number;
  /** Extra controls in the header, before the size and close buttons. */
  controls?: HTMLElement[];
  /** After the user has moved or resized it. */
  onResize?(): void;
  /** Asked before it closes: false keeps it open. */
  mayClose?(): boolean;
  onClosed?(): void;
}

export interface FloatingWindow {
  /** The window; what it shows goes in here, after the header. */
  win: HTMLElement;
  /** Closes it unless `mayClose` objects. */
  close(): void;
  /** Closes it without asking. */
  dismiss(): void;
  /** Brings it in front of the others. */
  raise(): void;
}

export function createFloatingWindow(options: FloatingWindowOptions): FloatingWindow {
  let rect = loadRect(options.storageKey) ?? centred(options.width, options.height);
  let fullSize = false;

  const win = el('div', 'guideWindow');
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', options.title);
  win.tabIndex = -1;

  const sizeBtn = el('button', 'guideHeaderBtn');
  sizeBtn.type = 'button';
  sizeBtn.append(createIcon('fit'));
  const closeBtn = el('button', 'guideHeaderBtn', '✕');
  closeBtn.type = 'button';
  closeBtn.title = 'Close (Esc)';
  closeBtn.setAttribute('aria-label', 'Close');
  const header = el(
    'div',
    'guideHeader',
    el('h2', '', options.title),
    ...(options.controls ?? []),
    sizeBtn,
    closeBtn,
  );
  header.title = 'Drag to move, double-click for full size';
  win.append(header);

  function applyRect(): void {
    const r = fullSize
      ? clampRect({ x: MARGIN, y: MARGIN, w: window.innerWidth, h: window.innerHeight })
      : rect;
    win.style.left = `${r.x}px`;
    win.style.top = `${r.y}px`;
    win.style.width = `${r.w}px`;
    win.style.height = `${r.h}px`;
    const label = fullSize ? 'Back to the earlier size' : 'Full size';
    sizeBtn.title = label;
    sizeBtn.setAttribute('aria-label', label);
    sizeBtn.setAttribute('aria-pressed', String(fullSize));
  }
  function toggleFullSize(): void {
    fullSize = !fullSize;
    applyRect();
  }

  /** Follows the pointer from a press on `handle`: `move` gets the distance so far and the
   * rectangle at the start. */
  function onDrag(handle: HTMLElement, move: (dx: number, dy: number, from: Rect) => Rect): void {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || (e.target as Element).closest('button')) return;
      e.preventDefault();
      // From full size, a drag starts at the size it is seen at.
      const from = fullSize
        ? clampRect({ x: MARGIN, y: MARGIN, w: window.innerWidth, h: window.innerHeight })
        : { ...rect };
      let moved = false;
      handle.setPointerCapture(e.pointerId);
      const onMove = (ev: PointerEvent): void => {
        const dx = ev.clientX - e.clientX;
        const dy = ev.clientY - e.clientY;
        if (!moved && Math.hypot(dx, dy) < 3) return;
        moved = true;
        fullSize = false;
        rect = clampRect(move(dx, dy, from));
        applyRect();
      };
      const onEnd = (): void => {
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onEnd);
        handle.removeEventListener('pointercancel', onEnd);
        if (!moved) return;
        storeRect(options.storageKey, rect);
        options.onResize?.();
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onEnd);
      handle.addEventListener('pointercancel', onEnd);
    });
  }

  onDrag(header, (dx, dy, from) => ({ ...from, x: from.x + dx, y: from.y + dy }));
  for (const side of ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw']) {
    const handle = el('div', `guideResize guideResize--${side}`);
    onDrag(handle, (dx, dy, from) => {
      const r = { ...from };
      // The opposite edge stays put, also when the window can't get any smaller or larger.
      if (side.includes('e')) r.w = Math.min(from.w + dx, window.innerWidth - from.x - MARGIN);
      if (side.includes('s')) r.h = Math.min(from.h + dy, window.innerHeight - from.y - MARGIN);
      if (side.includes('w')) {
        r.w = Math.max(MIN_W, Math.min(from.w - dx, from.x + from.w - MARGIN));
        r.x = from.x + from.w - r.w;
      }
      if (side.includes('n')) {
        r.h = Math.max(MIN_H, Math.min(from.h - dy, from.y + from.h - MARGIN));
        r.y = from.y + from.h - r.h;
      }
      return r;
    });
    win.append(handle);
  }

  function onWindowResize(): void {
    rect = clampRect(rect);
    applyRect();
  }
  function dismiss(): void {
    win.remove();
    window.removeEventListener('resize', onWindowResize);
    options.onClosed?.();
  }
  function close(): void {
    if (options.mayClose?.() !== false) dismiss();
  }

  sizeBtn.addEventListener('click', toggleFullSize);
  header.addEventListener('dblclick', (e) => {
    if (!(e.target as Element).closest('button')) toggleFullSize();
  });
  closeBtn.addEventListener('click', close);
  // Keys pressed while reading are the window's: the arrows scroll it rather than nudge the
  // selected component, and Ctrl+C copies its text.
  win.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') close();
  });
  win.addEventListener('copy', (e) => e.stopPropagation());
  // With several open, the one being used is in front.
  function raise(): void {
    for (const other of document.querySelectorAll<HTMLElement>('.guideWindow')) {
      other.style.zIndex = other === win ? '981' : '';
    }
  }
  win.addEventListener('pointerdown', raise);
  window.addEventListener('resize', onWindowResize);

  applyRect();
  document.body.appendChild(win);
  raise();
  return { win, close, dismiss, raise };
}

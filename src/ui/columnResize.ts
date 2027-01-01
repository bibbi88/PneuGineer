/** Columns of a table in a window that are made wider or narrower by dragging the line after
 * their heading, as in a spreadsheet. A double click on one lets the table find its widths by
 * itself again. What they are set to is remembered under `key`. */

const MIN = 32;

function load(key: string, count: number): number[] | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return Array.isArray(saved) &&
      saved.length === count &&
      saved.every((w) => typeof w === 'number' && w >= MIN && w < 5000)
      ? (saved as number[])
      : null;
  } catch {
    return null;
  }
}

function keep(key: string, widths: number[] | null): void {
  try {
    if (widths) localStorage.setItem(key, JSON.stringify(widths));
    else localStorage.removeItem(key);
  } catch {
    // Storage unavailable: they hold while the window is open.
  }
}

export function makeColumnsResizable(table: HTMLTableElement, key: string): void {
  const heads = [...table.querySelectorAll<HTMLTableCellElement>('thead th')];

  function apply(widths: number[] | null): void {
    table.classList.toggle('bomTable--sized', widths !== null);
    table.style.width = widths ? `${widths.reduce((a, b) => a + b, 0)}px` : '';
    heads.forEach((th, i) => {
      th.style.width = widths ? `${widths[i]!}px` : '';
    });
  }
  apply(load(key, heads.length));

  heads.forEach((th, n) => {
    const handle = document.createElement('span');
    handle.className = 'columnResize';
    handle.title = 'Drag to change the width, double-click for automatic widths';
    th.append(handle);
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const from = heads.map((h) => h.getBoundingClientRect().width);
      let widths: number[] | null = null;
      handle.setPointerCapture(e.pointerId);
      const onMove = (ev: PointerEvent): void => {
        const dx = ev.clientX - e.clientX;
        if (!widths && Math.abs(dx) < 3) return;
        widths = from.map((w, i) => Math.round(i === n ? Math.max(MIN, w + dx) : w));
        apply(widths);
      };
      const onEnd = (): void => {
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onEnd);
        handle.removeEventListener('pointercancel', onEnd);
        if (widths) keep(key, widths);
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onEnd);
      handle.addEventListener('pointercancel', onEnd);
    });
    handle.addEventListener('dblclick', () => {
      apply(null);
      keep(key, null);
    });
  });
}

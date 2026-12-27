import { afterEach, describe, expect, it } from 'vitest';
import { initViewport } from './viewport';

describe('the mouse wheel and middle button', () => {
  afterEach(() => document.body.replaceChildren());

  it('move the canvas, but not under a window in front of it', () => {
    const add = (parent: Element, className: string): HTMLElement => {
      const el = parent.appendChild(document.createElement('div'));
      el.className = className;
      return el;
    };
    const workspace = add(document.body, 'workspace');
    const view = initViewport(add(workspace, ''), workspace, add(workspace, ''));
    const roll = (on: Element, type: string, init: MouseEventInit): boolean => {
      const Kind = type === 'wheel' ? WheelEvent : MouseEvent;
      return on.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, ...init }));
    };
    const wheel = { deltaY: 100 } as WheelEventInit;

    for (const name of ['guideWindow', 'modalBackdrop']) {
      const inside = add(add(document.body, name), '');
      // Not prevented: the browser scrolls what is under the pointer.
      expect(roll(inside, 'wheel', wheel)).toBe(true);
      expect(roll(inside, 'mousedown', { button: 1 })).toBe(true);
      expect(view.getTransform().scale).toBe(1);
    }
    expect(roll(workspace, 'wheel', wheel)).toBe(false);
    expect(view.getTransform().scale).toBeLessThan(1);
    expect(roll(workspace, 'mousedown', { button: 1 })).toBe(false);
  });
});

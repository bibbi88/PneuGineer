import { afterEach, describe, expect, it } from 'vitest';
import { openTipsDialog } from './tipsDialog';

const win = (): HTMLElement | null => document.querySelector('.guideWindow');
const items = (): HTMLButtonElement[] => [
  ...document.querySelectorAll<HTMLButtonElement>('.guideListItem'),
];
function search(text: string): void {
  const field = document.querySelector<HTMLInputElement>('.libFilter');
  if (!field) throw new Error('no search field');
  field.value = text;
  field.dispatchEvent(new Event('input'));
}

describe('openTipsDialog', () => {
  afterEach(() => {
    document.querySelector<HTMLButtonElement>('.guideHeaderBtn[aria-label="Close"]')?.click();
    document.body.replaceChildren();
    localStorage.clear();
  });

  it('starts with the shortcuts, and shows every subject', () => {
    openTipsDialog();
    expect(document.querySelectorAll('.guideTable').length).toBeGreaterThan(1);
    const names = items().map((b) => b.textContent);
    for (const name of names.slice(1)) {
      items()
        .find((b) => b.textContent === name)
        ?.click();
      expect(document.querySelector('.guidePage h2')?.textContent).toBe(name);
      expect(document.querySelectorAll('.tipsList li').length).toBeGreaterThan(0);
    }
  });

  it('searches tips and shortcuts together', () => {
    openTipsDialog();
    search('ctrl+z');
    expect(document.querySelector('.guidePage')?.textContent).toContain('Undo');
    search('splice');
    expect(document.querySelectorAll('.tipsList li')).toHaveLength(1);
    search('zzz');
    expect(document.querySelector('.guidePage')?.textContent).toBe('Nothing found.');
  });

  it('leaves the canvas usable, opens once and closes with Escape', () => {
    openTipsDialog();
    openTipsDialog();
    expect(document.querySelectorAll('.guideWindow')).toHaveLength(1);
    expect(document.querySelector('.modalBackdrop')).toBeNull();
    document
      .querySelector('.guidePage')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(win()).toBeNull();
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appState } from '../app/AppState';
import { componentRegistry, createComponent } from '../components/registry';
import {
  GUIDE_DETAILS,
  GUIDE_ENTRIES,
  guideEntry,
  guideEntryForType,
  guideSections,
  searchGuide,
} from '../guide';
import { symbolPicture, withGuideComponent } from '../guide/symbolPicture';
import { clearSelection, selectOnly } from '../interaction/selection';
import { openComponentGuide } from './componentGuide';

function guide(): HTMLElement | null {
  return document.querySelector('.guideWindow');
}
function pageTitle(): string | null | undefined {
  return guide()?.querySelector('.guidePage h2')?.textContent;
}
function markedCards(): Array<string | null | undefined> {
  return [...document.querySelectorAll('.guideCard--current')].map(
    (c) => c.querySelector('.guideCardTitle')?.textContent,
  );
}
function closeGuide(): void {
  document.querySelector<HTMLButtonElement>('.guideHeaderBtn[aria-label="Close"]')?.click();
}
function place(type: string) {
  const layer = document.body.appendChild(document.createElement('div'));
  const comp = createComponent(type, { compLayer: layer }, 0, 0);
  appState.components.push(comp);
  return comp;
}

describe('the guide’s contents', () => {
  it('has a page for every component in the library', () => {
    for (const [key, entry] of componentRegistry) {
      if (!entry.placeable) continue;
      const type = withGuideComponent({ type: key }, 'symbol', (c) => c.type);
      expect(guideEntryForType(type), key).toBeDefined();
    }
  });

  it('has unique ids, one page per type, and working links', () => {
    const ids = GUIDE_ENTRIES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const types = GUIDE_ENTRIES.flatMap((e) => e.types);
    expect(new Set(types).size).toBe(types.length);
    for (const e of GUIDE_ENTRIES) {
      for (const id of e.related ?? []) expect(guideEntry(id), `${e.id} → ${id}`).toBeDefined();
    }
  });

  it('draws its pictures with settings the components really have', () => {
    for (const e of GUIDE_ENTRIES) {
      for (const s of e.sections) {
        const seen = new Set<string>();
        for (const v of s.variants ?? []) {
          if (!v.symbol) continue;
          const { type, state } = v.symbol;
          const snap = withGuideComponent(v.symbol, 'symbol', (c) => c.snapshot());
          for (const [k, value] of Object.entries(state ?? {})) {
            // An ordinary roller is the one setting left out when it has its default.
            if (type === 'limitValve32' && value === 'roller') continue;
            // An electric button has no signal name; the pictures share one with the contact.
            if (type === 'elecPushButton' && k === 'key') continue;
            expect(snap[k], `${e.id} / ${v.title} / ${k}`).toEqual(value);
          }
          if (s.compare) {
            seen.add(JSON.stringify([type, ...s.compare.map((k) => snap[k] ?? null)]));
          }
        }
        if (s.compare) expect(seen.size, `${e.id} / ${s.heading}`).toBe(s.variants?.length);
      }
    }
  });

  it('draws the inside with the settings asked for, not the default ones', () => {
    const inside = (type: string, state: Record<string, unknown>) =>
      symbolPicture({ type, state }, 'cutaway').querySelector('.cutaway')?.innerHTML;
    expect(inside('valve52', { state: 0 })).not.toBe(inside('valve52', { state: 1 }));
    expect(inside('valve52Cfg', { left: 'solenoid', right: 'spring' })).not.toBe(
      inside('valve52Cfg', { left: 'air', right: 'air' }),
    );
  });

  it('is found by name first, then by what the text mentions', () => {
    expect(searchGuide('shuttle')[0]?.id).toBe('or');
    expect(searchGuide('memory valve')[0]?.id).toBe('valve52');
    expect(searchGuide('METER-OUT').map((e) => e.id)).toContain('oneway');
    expect(searchGuide('zzz')).toEqual([]);
  });
});

describe('the in-depth texts', () => {
  it('cover every page but the glossary, with questions', () => {
    for (const e of GUIDE_ENTRIES) {
      if (e.id === 'glossary') continue;
      expect(GUIDE_DETAILS[e.id]?.sections.length, e.id).toBeGreaterThan(1);
      expect(GUIDE_DETAILS[e.id]?.questions.length, e.id).toBeGreaterThan(1);
    }
    for (const id of Object.keys(GUIDE_DETAILS)) expect(guideEntry(id), id).toBeDefined();
  });

  it('are all shown, each heading once', () => {
    for (const e of GUIDE_ENTRIES) {
      const headings = guideSections(e, 'deep').map((s) => s.heading);
      const added = GUIDE_DETAILS[e.id]?.sections.length ?? 0;
      expect(headings.length, e.id).toBe(e.sections.length + added);
      expect(new Set(headings).size, e.id).toBe(headings.length);
    }
  });

  it('leave the introduction short', () => {
    for (const e of GUIDE_ENTRIES) {
      const intro = guideSections(e, 'intro');
      const deep = guideSections(e, 'deep');
      for (const s of intro) expect(deep, e.id).toContain(s);
      if (e.id === 'glossary') continue;
      const words = JSON.stringify([e.intro, intro]).split(/\s+/).length;
      expect(words, e.id).toBeLessThan(260);
    }
    // Every section named as kept does exist.
    expect(guideSections(guideEntry('symbols')!, 'intro')).toHaveLength(3);
    expect(guideSections(guideEntry('valve32limit')!, 'intro')).toHaveLength(1);
    expect(guideSections(guideEntry('eleccontact')!, 'intro')).toHaveLength(2);
  });

  it('are searched only when they are shown', () => {
    expect(searchGuide('optocouplers')).toEqual([]);
    expect(searchGuide('optocouplers', 'deep').map((e) => e.id)).toEqual(['plc']);
  });
});

describe('the guide’s window', () => {
  beforeEach(() => {
    localStorage.clear();
    appState.components.length = 0;
    clearSelection();
  });
  afterEach(() => {
    closeGuide();
    document.body.replaceChildren();
  });

  it('opens at the component asked for, and only once', () => {
    openComponentGuide('orValve');
    expect(pageTitle()).toBe('OR valve');
    openComponentGuide('andValve');
    expect(document.querySelectorAll('.guideWindow')).toHaveLength(1);
    expect(pageTitle()).toBe('AND valve');
    expect(guide()?.textContent).toContain('Claude');
  });

  // Draws every page there is, so it gets longer than the usual 5 s on a busy machine.
  it('shows every page', () => {
    openComponentGuide();
    for (const e of GUIDE_ENTRIES) {
      const item = [...document.querySelectorAll<HTMLButtonElement>('.guideListItem')].find(
        (b) => b.textContent === e.title,
      );
      item?.click();
      expect(pageTitle()).toBe(e.title);
    }
  }, 20_000);

  it('switches between introduction and in depth, and remembers which', () => {
    const depthBtn = (label: string) =>
      [...document.querySelectorAll<HTMLButtonElement>('.guideDepth button')].find(
        (b) => b.textContent === label,
      );
    openComponentGuide('valve52');
    expect(guide()?.textContent).not.toContain('What a pilot is');
    depthBtn('In depth')?.click();
    expect(pageTitle()).toBe('5/2 valve');
    expect(guide()?.textContent).toContain('What a pilot is');
    expect(document.querySelectorAll('.guideQuestion')).toHaveLength(
      GUIDE_DETAILS.valve52?.questions.length ?? 0,
    );
    expect(depthBtn('In depth')?.getAttribute('aria-pressed')).toBe('true');
    closeGuide();
    openComponentGuide('orValve');
    expect(document.querySelector('.guideContents')).not.toBeNull();
    depthBtn('Introduction')?.click();
    expect(document.querySelector('.guideContents')).toBeNull();
  });

  it('leaves nothing of its pictures in the circuit or the page', () => {
    openComponentGuide('valve52');
    closeGuide();
    expect(appState.components).toHaveLength(0);
    expect(document.querySelectorAll('.comp')).toHaveLength(0);
  });

  it('marks the alternative the selected component has, and follows it', () => {
    localStorage.setItem('pneugineer.guideDepth', 'deep');
    const valve = place('timeDelayValve');
    selectOnly(valve.id);
    openComponentGuide();
    expect(markedCards()).toEqual(['On-delay, normally closed']);
    valve.restore({ ...valve.snapshot(), offDelay: true });
    appState.markDirty();
    expect(markedCards()).toEqual(['Off-delay, normally closed']);
    clearSelection();
    expect(markedCards()).toEqual([]);
  });

  it('knows a fixed 5/2 type as the settings it amounts to', () => {
    localStorage.setItem('pneugineer.guideDepth', 'deep');
    const valve = place('valve52Mono');
    selectOnly(valve.id);
    openComponentGuide();
    expect(markedCards()).toContain('Pilot and spring: monostable');
    expect(markedCards()).toContain('Direct');
  });

  it('closes with Escape without the canvas seeing the key', () => {
    let seen = 0;
    const count = (): void => void seen++;
    window.addEventListener('keydown', count);
    openComponentGuide('orValve');
    document
      .querySelector('.guidePage')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    window.removeEventListener('keydown', count);
    expect(guide()).toBeNull();
    expect(seen).toBe(0);
  });

  it('opens again with the size it was given', () => {
    localStorage.setItem(
      'pneugineer.guideWindow',
      JSON.stringify({ x: 20, y: 30, w: 500, h: 400 }),
    );
    openComponentGuide();
    expect(guide()?.style.width).toBe('500px');
    expect(guide()?.style.left).toBe('20px');
  });
});

describe('the valve set-up', () => {
  const setup = (): HTMLElement | null => document.querySelector('.guideSetup');
  const button = (label: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('.guideWindow button')].find(
      (b) => b.textContent === label,
    );
  function choose(key: string, value: string): void {
    const select = document.querySelector<HTMLSelectElement>(`select[data-key="${key}"]`);
    if (!select) throw new Error(`no field ${key}`);
    select.value = value;
    expect(select.value).toBe(value);
    select.dispatchEvent(new Event('change'));
  }

  beforeEach(() => {
    localStorage.clear();
    appState.components.length = 0;
    appState.connections.length = 0;
    clearSelection();
  });
  afterEach(() => {
    closeGuide();
    button('Don’t apply')?.click();
    document.body.replaceChildren();
    appState.components.length = 0;
  });

  it('tells about the valve that is chosen, and touches nothing when it isn’t linked', () => {
    openComponentGuide('valve52');
    expect(setup()?.textContent).toContain('Nothing on the canvas changes');
    choose('left', 'solenoid');
    choose('right', 'spring');
    expect(setup()?.querySelector('.guideSetupTitle')?.textContent).toBe(
      '5/2 valve with solenoid and spring return',
    );
    closeGuide();
    expect(guide()).toBeNull();
  });

  it('starts from the component it was opened from, and applies on request', () => {
    const valve = place('valve52Cfg');
    valve.restore({ ...valve.snapshot(), left: 'button', right: 'spring' });
    openComponentGuide(valve);
    expect(setup()?.textContent).toContain('Linked to');
    expect(setup()?.textContent).toContain('push button and spring return');
    choose('pilotSupply', 'internal');
    expect(valve.snapshot().pilotSupply).toBe('none');
    [...document.querySelectorAll<HTMLButtonElement>('.guideLink--primary')][0]?.click();
    expect(valve.snapshot()).toMatchObject({ left: 'button', pilotSupply: 'internal' });
    closeGuide();
    expect(guide()).toBeNull();
  });

  it('asks on closing with changes, and does as answered', () => {
    const valve = place('timeDelayValve');
    openComponentGuide(valve);
    choose('delaySec', '5');
    closeGuide();
    const prompt = document.querySelector('.guidePrompt');
    expect(prompt?.textContent).toContain('Time');
    button('Keep reading')?.click();
    expect(guide()).not.toBeNull();
    closeGuide();
    button('Apply')?.click();
    expect(guide()).toBeNull();
    expect(valve.snapshot().delaySec).toBe(5);

    openComponentGuide(valve);
    choose('delaySec', '1');
    closeGuide();
    button('Don’t apply')?.click();
    expect(guide()).toBeNull();
    expect(valve.snapshot().delaySec).toBe(5);
  });

  it('asks before it turns to another component', () => {
    const valve = place('valve52Cfg');
    const other = place('orValve');
    openComponentGuide(valve);
    choose('pilotSupply', 'internal');
    openComponentGuide(other);
    expect(pageTitle()).toBe('5/2 valve');
    button('Apply')?.click();
    expect(valve.snapshot().pilotSupply).toBe('internal');
    expect(pageTitle()).toBe('OR valve');
  });

  it('follows changes on the canvas and keeps its own', () => {
    const valve = place('valve52Cfg');
    openComponentGuide(valve);
    choose('pilotSupply', 'external');
    valve.restore({ ...valve.snapshot(), left: 'roller', sensor14: 'A0' });
    appState.markDirty();
    expect(setup()?.textContent).toContain('roller and spring return, external pilot');
    appState.removeComponent(valve.id);
    expect(setup()?.textContent).toContain('Nothing on the canvas changes');
    closeGuide();
    expect(guide()).toBeNull();
  });
});

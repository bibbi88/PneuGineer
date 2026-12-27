import { describe, expect, it } from 'vitest';
import { hasPdfGlyph } from '../persistence/pdfText';
import { configurableFor, settle, type Configurable, type GuideConfig } from './configure';
import { GUIDE_CREDIT, GUIDE_DETAILS, GUIDE_ENTRIES } from './index';
import { withGuideComponent } from './symbolPicture';

const PAGES = ['valve52', 'valve53', 'solenoidvalves', 'valve32button', 'valve32air', 'timedelay'];

function api(page: string): Configurable {
  const found = configurableFor(page);
  if (!found) throw new Error(`no set-up on ${page}`);
  return found;
}

/** Every set-up there is, leaving out what only changes the port ends and the drawing. */
function everySetup(c: Configurable, start: GuideConfig): GuideConfig[] {
  const seen = new Map<string, GuideConfig>();
  const queue = [settle(c, start)];
  for (let cfg = queue.pop(); cfg; cfg = queue.pop()) {
    const id = c
      .fields(cfg)
      .map((f) => cfg?.[f.key])
      .join('|');
    if (seen.has(id)) continue;
    seen.set(id, cfg);
    for (const f of c.fields(cfg)) {
      if (['silencer5', 'shown', 'delaySec'].includes(f.key)) continue;
      for (const [value] of f.options) queue.push(settle(c, { ...cfg, [f.key]: value }));
    }
  }
  return [...seen.values()];
}

describe('the valve set-ups’ texts', () => {
  it('are whole for every set-up, in both depths', () => {
    for (const page of ['valve52', 'valve32button', 'timedelay']) {
      const c = api(page);
      const all = everySetup(c, c.start(page));
      expect(all.length).toBeGreaterThan(10);
      const titles = new Set(all.map((cfg) => c.describe(cfg, 'intro').title));
      expect(titles.size).toBeGreaterThan(3);
      for (const cfg of all) {
        const intro = c.describe(cfg, 'intro');
        const deep = c.describe(cfg, 'deep');
        const id = JSON.stringify(cfg);
        expect(deep.sections.length, id).toBeGreaterThan(intro.sections.length);
        expect(deep.sections.slice(0, intro.sections.length), id).toEqual(intro.sections);
        const headings = deep.sections.map((s) => s.heading);
        expect(new Set(headings).size, id).toBe(headings.length);
        for (const s of deep.sections) {
          const strings = [s.heading, ...(s.paragraphs ?? []), ...(s.list ?? [])];
          strings.push(...(s.table?.rows.flat() ?? []), ...(s.after ?? []));
          for (const text of strings) {
            expect(text.trim(), id).not.toBe('');
            expect(text, id).not.toMatch(/undefined|null|\[object|NaN| {2}|\.\./);
          }
          for (const row of s.table?.rows ?? []) expect(row).toHaveLength(s.table!.head.length);
        }
      }
    }
  });

  it('draw a valve that has just those settings', () => {
    for (const page of PAGES) {
      const c = api(page);
      const start = settle(c, c.start(page));
      for (const f of c.fields(start)) {
        for (const [value] of f.options) {
          const cfg = settle(c, { ...start, [f.key]: value });
          const { type, state } = c.symbol(cfg);
          const back = withGuideComponent({ type, state: state ?? {} }, 'symbol', (comp) =>
            c.fromComponent(comp.type, comp.snapshot()),
          );
          for (const g of c.fields(cfg)) {
            if (g.key === 'shown') continue;
            expect(back?.[g.key], `${page} ${f.key}=${value}: ${g.key}`).toBe(cfg[g.key]);
          }
        }
      }
    }
  });

  it('say what the simulation does with the ports', () => {
    const c = api('valve53');
    const intro = (centre: string) =>
      JSON.stringify(c.describe({ ...c.start('valve53'), centre }, 'intro').sections[0]);
    expect(intro('exhaust')).toContain('4 → 5, 2 → 3; 1 blocked');
    expect(intro('pressure')).toContain('1 → 4, 1 → 2');
    expect(c.describe({ ...c.start('valve53'), centre: 'closed' }, 'intro').title).toBe(
      '5/3 valve with two air pilots, closed centre',
    );
  });

  it('use only characters the PDF can write', () => {
    const c = api('valve52');
    const texts = JSON.stringify([
      GUIDE_ENTRIES,
      GUIDE_DETAILS,
      GUIDE_CREDIT,
      everySetup(c, c.start('valve52')).map((cfg) => c.describe(cfg, 'deep')),
    ]);
    expect([...new Set(texts)].filter((ch) => !hasPdfGlyph(ch))).toEqual([]);
  });
});

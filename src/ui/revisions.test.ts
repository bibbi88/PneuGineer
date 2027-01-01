import { beforeEach, describe, expect, it } from 'vitest';
import { appState } from '../app/AppState';
import {
  cleanRevision,
  nextRevision,
  noRevisions,
  readLogo,
  readRevisions,
  savedRevisions,
} from '../app/drawingInfo';
import { initDocuments, newDocument } from '../app/documents';
import { keepOwnLogo } from '../app/ownLogo';
import { circuitLink, fetchStartCircuit, parseStartLink } from '../app/startLink';
import type { ComponentFactoryContext } from '../components/registry';
import { emptyBom } from '../bom/partInfo';
import { svgToDxf } from '../persistence/exportDxf';
import { bomRect, rowsLeftOut } from './bomSheet';
import { initPageFrame, renderPageFrame } from './pageFrame';
import { revisionRect } from './revisionSheet';
import { setLogoShown } from './titleLogo';
import { serializeProject } from '../persistence/project';
import { addRevision } from './revisionsWindow';
import type { ViewportAdapter } from './viewport';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const sheet = { x: 0, y: 0, w: 1800, h: 1280, titleW: 480, titleH: 130 };
const layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
const texts = (sel: string): Array<string | null> =>
  [...layer.querySelectorAll(`${sel} text`)].map((t) => t.textContent);

beforeEach(() => {
  appState.components = [];
  appState.bom = emptyBom();
  appState.revisions = noRevisions();
  appState.logo = undefined;
  appState.showLogo = true;
  appState.projectAuthor = 'Jane';
  appState.pageFrameSize = 'a4';
  initPageFrame(
    layer,
    { getName: () => 'Press', setName: () => {} },
    {} as ViewportAdapter,
    document.createElement('div'),
  );
});

describe('revisions', () => {
  it.each([
    [undefined, 'A'],
    ['A', 'B'],
    ['Z', 'AA'],
    ['AZ', 'BA'],
    ['c', 'd'],
    ['9', '10'],
    ['01', '02'],
    ['P1', 'P2'],
    ['?', ''],
  ])('after %s comes %s', (last, next) => expect(nextRevision(last)).toBe(next));

  it('are shown from the first one added, and the latest in the title block', () => {
    renderPageFrame();
    expect(layer.querySelector('.pageFrameRevisions')).toBeNull();
    expect([...layer.querySelectorAll('text')].map((t) => t.textContent)).not.toContain(
      'Revision:',
    );
    addRevision();
    addRevision();
    expect(appState.revisions.rows.map((r) => [r.rev, r.by])).toEqual([
      ['A', 'Jane'],
      ['B', 'Jane'],
    ]);
    expect(texts('.pageFrameRevisions')).toEqual(expect.arrayContaining(['Rev', 'A', 'B']));
    const all = [...layer.children].map((t) => t.textContent);
    expect(all[all.indexOf('Revision:') + 1]).toBe('B');
  });

  it('keep the newest when there are too many', () => {
    appState.revisions = {
      show: true,
      rows: Array.from({ length: 80 }, (_, i) => cleanRevision({ rev: String(i + 1) })),
    };
    renderPageFrame();
    const shown = texts('.pageFrameRevisions');
    expect(shown).toContain('80');
    expect(shown).not.toContain('1');
    expect(shown.some((t) => /^and \d+ earlier$/.test(t ?? ''))).toBe(true);
  });

  it('are not run into by the bill of materials below them', () => {
    appState.bom.rows = Array.from({ length: 60 }, () => ({ qty: 1, description: 'x' }));
    const before = rowsLeftOut(sheet);
    appState.revisions = {
      show: true,
      rows: Array.from({ length: 10 }, () => cleanRevision({ rev: 'A' })),
    };
    expect(rowsLeftOut(sheet)).toBeGreaterThan(before);
    const r = revisionRect(sheet)!;
    expect(bomRect(sheet)!.y).toBeGreaterThanOrEqual(r.y + r.h);
  });

  it('are saved, and read with care', () => {
    expect(savedRevisions(noRevisions())).toBeUndefined();
    addRevision();
    appState.revisions.width = 600;
    const saved: unknown = JSON.parse(JSON.stringify(savedRevisions(appState.revisions)));
    expect(readRevisions(saved)).toEqual(appState.revisions);
    expect(readRevisions({ rows: [null, { rev: 3, by: ' a  b ' }] }).rows).toEqual([
      cleanRevision({ by: 'a b' }),
    ]);
  });
});

describe('the logo', () => {
  it('is PneuGineer’s by itself, a picture, or none', () => {
    renderPageFrame();
    expect(layer.querySelector('.pageFrameLogo text')?.textContent).toBe('PneuGineer');
    appState.logo = PNG;
    renderPageFrame();
    expect(layer.querySelector('.pageFrameLogo image')?.getAttribute('href')).toBe(PNG);
    appState.showLogo = false;
    renderPageFrame();
    expect(layer.querySelector('.pageFrameLogo')).toBeNull();
  });
  it('is only ever a picture within the file', () => {
    expect(readLogo(PNG)).toBe(PNG);
    for (const bad of [undefined, 5, 'https://example.com/a.png', 'data:text/html;base64,AAAA']) {
      expect(readLogo(bad)).toBeUndefined();
    }
  });
  it('is drawn in a DXF on the page frame’s layer', () => {
    renderPageFrame();
    expect(svgToDxf(layer, 1, false)).toContain('PneuGineer');
  });
  it('of one’s own is what new projects start with, and opened ones don’t', () => {
    localStorage.clear();
    const ctx = {} as ComponentFactoryContext;
    const view = {
      getTransform: () => ({ scale: 1, tx: 0, ty: 0 }),
      setTransform: () => {},
    } as unknown as ViewportAdapter;
    initDocuments({ ctx, viewport: view, getName: () => 'x', setName: () => {} }, { fresh: true });
    newDocument();
    expect(appState.logo).toBeUndefined();
    keepOwnLogo(PNG);
    newDocument();
    expect(appState.logo).toBe(PNG);
    newDocument('opened', { schemaVersion: 1, name: 'opened', comps: [], conns: [] });
    expect(appState.logo).toBeUndefined();
    keepOwnLogo(undefined);
    newDocument();
    expect(appState.logo).toBeUndefined();
    expect(appState.showLogo).toBe(true);
    setLogoShown(false);
    newDocument();
    expect(appState.showLogo).toBe(false);
    expect(serializeProject('x').hideLogo).toBe(true);
    newDocument('opened', { schemaVersion: 1, name: 'opened', comps: [], conns: [] });
    expect(appState.showLogo).toBe(true);
  });
  it('is in a link only with a page frame to show it', async () => {
    const file = { schemaVersion: 1, name: 'x', logo: PNG, comps: [], conns: [] } as const;
    const inLink = async (size: 'none' | 'a4'): Promise<unknown> => {
      const url = await circuitLink({
        ...file,
        comps: [],
        conns: [],
        pageFrame: { size, x: 0, y: 0 },
      });
      const start = parseStartLink(new URL(url).search, new URL(url).hash);
      return (await fetchStartCircuit(start.circuit!)).logo;
    };
    expect(await inLink('a4')).toBe(PNG);
    expect(await inLink('none')).toBeUndefined();
  });
});

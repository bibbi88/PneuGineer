import { beforeEach, describe, expect, it } from 'vitest';
import { appState } from './AppState';
import { canEdit, Modes } from './modes';
import {
  activeDocument,
  closeDocument,
  duplicateDocument,
  initDocuments,
  isDocumentDiscardable,
  isDocumentEmpty,
  listDocuments,
  markLabSaved,
  newDocument,
  setDocumentLocked,
  setDocumentMode,
  switchDocument,
  prepareToOpen,
  resetDocuments,
  setLabState,
  unsavedDocuments,
} from './documents';
import { resetSettings } from './settings';
import { resetHistory } from '../history/historyStore';
import type { ViewportAdapter } from '../ui/viewport';

const viewport: ViewportAdapter = {
  clientToWorld: (cx, cy) => ({ x: cx, y: cy }),
  applyTransform: () => {},
  getTransform: () => ({ scale: 1, tx: 0, ty: 0 }),
  setTransform: () => {},
  setGridVisible: () => {},
};
let name = 'project';

describe('every tab has a lab', () => {
  beforeEach(() => {
    localStorage.clear();
    resetDocuments();
    resetSettings();
    resetHistory();
    appState.components = [];
    appState.connections = [];
    name = 'project';
    initDocuments({
      ctx: { compLayer: document.createElement('div') },
      viewport,
      getName: () => name,
      setName: (n) => {
        name = n;
      },
    });
  });

  it('gives every tab a lab: a plate on it makes the tab non-empty', () => {
    const id = activeDocument()!.id;
    expect(isDocumentEmpty(id)).toBe(true);
    setLabState(id, '{"comps":[],"tubes":[]}', true);
    expect(isDocumentEmpty(id)).toBe(true);
    setLabState(id, '{"comps":[1],"tubes":[]}', false);
    expect(isDocumentEmpty(id)).toBe(false);
    expect(isDocumentDiscardable(id)).toBe(false);
    // A circuit being opened doesn't land in a tab whose lab has something on it.
    expect(prepareToOpen()).toBe('new');
  });

  it('counts a lab changed since it was saved as unsaved', () => {
    const id = activeDocument()!.id;
    setLabState(id, 'A', false);
    expect(unsavedDocuments().some((d) => d.id === id)).toBe(true);
    markLabSaved(id, 'A');
    expect(unsavedDocuments().some((d) => d.id === id)).toBe(false);
    setLabState(id, 'B', false);
    expect(unsavedDocuments().some((d) => d.id === id)).toBe(true);
  });

  it('duplicates a tab with its lab', () => {
    const id = activeDocument()!.id;
    setLabState(id, 'plate', false);
    duplicateDocument(id);
    expect(listDocuments()).toHaveLength(2);
    expect(activeDocument()?.lab).toBe('plate');
  });

  it('forgets the lab when the last tab is closed (it starts over empty)', () => {
    const id = activeDocument()!.id;
    setLabState(id, 'plate', false);
    closeDocument(id);
    expect(listDocuments()).toHaveLength(1);
    expect(activeDocument()?.lab).toBeUndefined();
  });

  it('remembers per tab whether it shows its lab, and locks a given schematic', () => {
    const first = activeDocument()!.id;
    setDocumentMode(first, 'lab');
    newDocument();
    expect(activeDocument()?.mode).toBeUndefined();
    switchDocument(first);
    expect(activeDocument()?.mode).toBe('lab');
    setDocumentLocked(first, true);
    expect(canEdit(Modes.STOP)).toBe(false);
    setDocumentLocked(first, false);
    expect(canEdit(Modes.STOP)).toBe(true);
  });
});

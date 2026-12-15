/**
 * The viewer's own settings (Settings dialog, ui/settingsDialog.ts) - how the app looks and
 * behaves for them in this browser, not part of any project.
 */

export interface Settings {
  /** Where the open documents are shown: as tabs above the canvas, or listed in the inspector. */
  docsPlace: 'tabs' | 'inspector';
  /** Show the tabs (or list) even while only one document is open. */
  docsAlways: boolean;
  /** Examples and loaded files open in a new document rather than replacing the current one
   * (an empty current document is used either way). */
  openInNewDoc: boolean;
  /** Show tips: the canvas shortcuts and the short explanations in the inspector. */
  showTips: boolean;
  /** Desktop app (Windows, Linux AppImage): look for a newer version at start - the one time the app goes on the
   * internet. Off: it never does. */
  checkUpdates: boolean;
  /** The toolbar's buttons: an icon with its name under it, or the icon alone. */
  toolbarStyle: 'text' | 'icons';
  /** The simulation model: flow (pressures, throttles, loads) or the older logic model (a line
   * has air or it has not), kept for a while as an option. */
  simulationModel: 'flow' | 'logic';
  /** Components drawn as ISO symbols, or as cutaways of the real parts (app/componentView.ts). */
  componentView: 'symbol' | 'cutaway';
  /** Light or dark: PneuGineer and PneuGineer Lab follow the same one. */
  theme: 'light' | 'dark';
}

const STORAGE_KEY = 'pneugineer.settings';

const DEFAULTS: Settings = {
  docsPlace: 'tabs',
  docsAlways: true,
  openInNewDoc: true,
  showTips: false,
  checkUpdates: true,
  toolbarStyle: 'text',
  simulationModel: 'flow',
  componentView: 'symbol',
  theme: 'light',
};

let settings: Settings = load();
const listeners: Array<() => void> = [];

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Settings>;
    return {
      docsPlace: saved.docsPlace === 'inspector' ? 'inspector' : 'tabs',
      docsAlways: typeof saved.docsAlways === 'boolean' ? saved.docsAlways : DEFAULTS.docsAlways,
      openInNewDoc:
        typeof saved.openInNewDoc === 'boolean' ? saved.openInNewDoc : DEFAULTS.openInNewDoc,
      showTips: typeof saved.showTips === 'boolean' ? saved.showTips : DEFAULTS.showTips,
      checkUpdates:
        typeof saved.checkUpdates === 'boolean' ? saved.checkUpdates : DEFAULTS.checkUpdates,
      toolbarStyle: saved.toolbarStyle === 'icons' ? 'icons' : DEFAULTS.toolbarStyle,
      simulationModel: saved.simulationModel === 'logic' ? 'logic' : DEFAULTS.simulationModel,
      componentView: saved.componentView === 'cutaway' ? 'cutaway' : DEFAULTS.componentView,
      theme: saved.theme === 'dark' ? 'dark' : DEFAULTS.theme,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

/** Settings for this page visit only, over the kept ones - e.g. a link that opens the cutaway
 * view (app/startLink.ts) - never written to the browser. */
let overrides: Partial<Settings> = {};
let merged: Settings = settings;

export function getSettings(): Readonly<Settings> {
  return merged;
}

/** Applies `change` for this page visit only, without keeping it in the browser. */
export function overrideSettings(change: Partial<Settings>): void {
  overrides = { ...overrides, ...change };
  merged = { ...settings, ...overrides };
  for (const cb of listeners) cb();
}

export function updateSettings(change: Partial<Settings>): void {
  settings = { ...settings, ...change };
  // A setting chosen now replaces this visit's override of it.
  for (const key of Object.keys(change) as Array<keyof Settings>) delete overrides[key];
  merged = { ...settings, ...overrides };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable: the setting still holds for this visit.
  }
  for (const cb of listeners) cb();
}

export function onSettingsChange(cb: () => void): void {
  listeners.push(cb);
}

/** Back to the defaults - for tests. */
export function resetSettings(): void {
  settings = { ...DEFAULTS };
  overrides = {};
  merged = settings;
}

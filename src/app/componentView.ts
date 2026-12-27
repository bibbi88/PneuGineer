/**
 * How components are drawn: their ISO 1219 symbols (the default), or as cutaways - a section
 * through the real part, its piston or spool moving and its chambers shaded by the air in them,
 * driven by the same simulation state (components/shared/cutaway.ts). The viewer's own choice,
 * kept with the settings; the circuit itself doesn't change.
 */
import { getSettings, onSettingsChange, updateSettings } from './settings';
import { onRemoved } from './componentLifetime';

export type ComponentView = 'symbol' | 'cutaway';

/** Set while drawAs() runs. */
let forced: ComponentView | null = null;

export function getComponentView(): ComponentView {
  return forced ?? getSettings().componentView;
}

/** Runs `draw` with components created in it drawn as `view`, whatever the viewer's setting -
 * for a throwaway component whose picture is taken (guide/symbolPicture.ts). */
export function drawAs<T>(view: ComponentView, draw: () => T): T {
  const before = forced;
  // The setting as it is, not the forced one, is what a later change is compared with.
  last ??= getComponentView();
  forced = view;
  try {
    return draw();
  } finally {
    forced = before;
  }
}

export function setComponentView(view: ComponentView): void {
  updateSettings({ componentView: view });
}

const watchers = new Set<{ el: Element; cb: (view: ComponentView) => void }>();
let last: ComponentView | null = null;

onSettingsChange(() => {
  const view = getComponentView();
  if (view === last) return;
  last = view;
  for (const w of [...watchers]) {
    w.cb(view);
  }
});

/** Calls `cb` with the view now and whenever it changes, until the component whose element is
 * `el` is removed. */
export function followComponentView(el: Element, cb: (view: ComponentView) => void): void {
  last ??= getComponentView();
  const w = { el, cb };
  watchers.add(w);
  onRemoved(el, () => watchers.delete(w));
  cb(getComponentView());
}

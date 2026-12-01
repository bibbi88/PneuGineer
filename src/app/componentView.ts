/**
 * How components are drawn: their ISO 1219 symbols (the default), or as cutaways - a section
 * through the real part, its piston or spool moving and its chambers shaded by the air in them,
 * driven by the same simulation state (components/shared/cutaway.ts). The viewer's own choice,
 * kept with the settings; the circuit itself doesn't change.
 */
import { getSettings, onSettingsChange, updateSettings } from './settings';

export type ComponentView = 'symbol' | 'cutaway';

export function getComponentView(): ComponentView {
  return getSettings().componentView;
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
    // A component deleted since: forgotten here too.
    if (!w.el.isConnected) {
      watchers.delete(w);
      continue;
    }
    w.cb(view);
  }
});

/** Calls `cb` with the view now and whenever it changes, for as long as `el` (the component's
 * element) is on the page. */
export function followComponentView(el: Element, cb: (view: ComponentView) => void): void {
  last ??= getComponentView();
  watchers.add({ el, cb });
  cb(getComponentView());
}

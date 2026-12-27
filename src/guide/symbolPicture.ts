import { drawAs, type ComponentView } from '../app/componentView';
import { createComponent } from '../components/registry';
import type { Component } from '../core/types';
import type { GuideSymbol } from './types';

/** Room left round the drawing, in its own px. */
const PAD = 5;

/** A throwaway component as `symbol` describes it, handed to `use` and then removed. It never
 * joins the circuit. */
export function withGuideComponent<T>(
  symbol: GuideSymbol,
  view: ComponentView,
  use: (comp: Component) => T,
): T {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed; left:-99999px; top:-99999px; visibility:hidden;';
  document.body.appendChild(host);
  try {
    return drawAs(view, () => {
      const comp = createComponent(symbol.type, { compLayer: host }, 0, 0);
      if (symbol.state) comp.restore({ ...comp.snapshot(), ...symbol.state });
      try {
        return use(comp);
      } finally {
        comp.el.remove();
      }
    });
  } finally {
    host.remove();
  }
}

/** A picture of `symbol`, cropped to what is drawn. The component's real artwork, so the guide
 * always shows what the canvas shows. */
export function symbolPicture(symbol: GuideSymbol, view: ComponentView = 'symbol'): SVGSVGElement {
  return withGuideComponent(symbol, view, (comp) => {
    const live = comp.el.querySelector<SVGSVGElement>('svg.compSvg');
    if (!live) throw new Error(`Component "${symbol.type}" has no svg to show`);
    // Without layout (tests) there is no box to measure: the whole canvas, then.
    const box =
      typeof live.getBBox === 'function'
        ? live.getBBox()
        : { x: 0, y: 0, width: comp.svgW, height: comp.svgH };
    const pic = live.cloneNode(true) as SVGSVGElement;
    const w = box.width + PAD * 2;
    const h = box.height + PAD * 2;
    pic.setAttribute('viewBox', `${box.x - PAD} ${box.y - PAD} ${w} ${h}`);
    pic.removeAttribute('width');
    pic.removeAttribute('height');
    pic.removeAttribute('style');
    pic.setAttribute('class', 'guidePicture');
    // Shown at most at the size it has on the canvas, times 1.3, so small and large symbols
    // keep their proportions to one another.
    pic.style.maxWidth = `${Math.round(w * 1.3)}px`;
    pic.setAttribute('aria-hidden', 'true');
    // The same coil name in the circuit doesn't make the example's a duplicate.
    for (const t of pic.querySelectorAll('.solenoidLabelDuplicate')) {
      t.classList.remove('solenoidLabelDuplicate');
    }
    return pic;
  });
}

/** Whether the component has a cutaway drawing (the electrical ones keep their symbols). */
export function hasCutaway(symbol: GuideSymbol): boolean {
  return withGuideComponent(
    symbol,
    'cutaway',
    (comp) => comp.el.querySelector('.cutaway') !== null,
  );
}

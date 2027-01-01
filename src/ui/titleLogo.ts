import { appState } from '../app/AppState';
import { keepOwnLogo, keepWithoutLogo } from '../app/ownLogo';
import { createSvgEl } from '../components/shared/svgHelpers';
import { choosePictureFile, loadPictureFile } from '../interaction/pictures';
import { BRAND_COLOR, MARK } from './brandMark';
import type { Rect } from './sheetTable';
import { showToast } from './toast';

/** The logo beside the title block: PneuGineer's, or a picture of the user's own. */

export const LOGO_W = 160;
const MARGIN = 12;
/** Longest side it is kept at, px: sharp in print, and light in the project file. */
const MAX_SIDE = 640;

/** Draws the cell `r` with the logo in it. With attributes only, so that it is the same in an
 * exported file. */
export function drawLogo(layer: SVGElement, r: Rect): void {
  const g = createSvgEl('g', { class: 'pageFrameLogo' });
  g.append(
    createSvgEl('rect', {
      x: r.x,
      y: r.y,
      width: r.w,
      height: r.h,
      class: 'pageFrameTitleBlock',
    }),
  );
  if (appState.logo) {
    g.append(
      createSvgEl('image', {
        x: r.x + MARGIN,
        y: r.y + MARGIN,
        width: r.w - MARGIN * 2,
        height: r.h - MARGIN * 2,
        href: appState.logo,
        preserveAspectRatio: 'xMidYMid meet',
      }),
    );
  } else {
    const size = 70;
    const cx = r.x + r.w / 2;
    const top = r.y + (r.h - size - 16) / 2;
    const mark = createSvgEl('g', {
      transform: `translate(${cx - size / 2} ${top}) scale(${size / 32})`,
    });
    mark.innerHTML = MARK;
    const name = createSvgEl('text', {
      x: cx,
      y: top + size + 8,
      'text-anchor': 'middle',
      'font-size': 17,
      'font-weight': 700,
      'font-family': 'Inter, Arial, Helvetica, sans-serif',
      fill: '#111',
    });
    const pneu = createSvgEl('tspan', { fill: BRAND_COLOR });
    pneu.textContent = 'Pneu';
    name.append(pneu, 'Gineer');
    g.append(mark, name);
  }
  layer.append(g);
}

/** Shows the logo or not, here and in new projects. */
export function setLogoShown(shown: boolean): void {
  appState.showLogo = shown;
  keepWithoutLogo(!shown);
  appState.markDirty();
}

export function setLogo(logo: string | undefined): void {
  appState.logo = logo;
  appState.markDirty();
}

/** Lets the user pick a picture for the logo, which new projects then have as well. */
export async function chooseLogo(): Promise<void> {
  const file = await choosePictureFile();
  if (!file) return;
  try {
    const { src } = await loadPictureFile(file, MAX_SIDE);
    const kept = keepOwnLogo(src);
    setLogo(src);
    showToast(
      kept
        ? 'New projects start with this logo too'
        : 'The browser couldn’t remember the logo: it is in this project only',
    );
  } catch {
    window.alert(`Couldn't read ${file.name} as a picture.`);
  }
}

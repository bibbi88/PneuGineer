/**
 * In the cutaway view (app/componentView.ts) the lines between the parts are drawn as the tubes
 * they are: a hose with a dark wall, white inside when empty, red with air in it, amber while
 * the air in it is on its way out to atmosphere. Electrical wires stay as they are. Styled by
 * CSS (#connLayer.tubes, ui/styles/app.css); the wall is an SVG filter outlining each line.
 */
const FILTER_ID = 'tubeWall';

export function setTubeView(on: boolean): void {
  const layer = document.getElementById('connLayer');
  if (!layer) return;
  if (on && !layer.querySelector(`#${FILTER_ID}`)) {
    const ns = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(ns, 'defs');
    // The line's own shape, grown by the wall's thickness and filled dark, under the line.
    defs.innerHTML =
      // In user space, and wide: a straight vertical or horizontal line has a bounding box with
      // no width (or height), which would leave a relative filter region empty.
      `<filter id="${FILTER_ID}" filterUnits="userSpaceOnUse" x="-100000" y="-100000" width="200000" height="200000">` +
      '<feMorphology in="SourceAlpha" operator="dilate" radius="1.4" result="grown"/>' +
      '<feFlood flood-color="#374151"/>' +
      '<feComposite in2="grown" operator="in" result="wall"/>' +
      '<feMerge><feMergeNode in="wall"/><feMergeNode in="SourceGraphic"/></feMerge>' +
      '</filter>';
    layer.insertBefore(defs, layer.firstChild);
  }
  layer.classList.toggle('tubes', on);
}

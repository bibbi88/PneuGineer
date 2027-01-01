import { bomPages } from '../bom/bomPages';
import { bomAsCsv, type TableFormat } from '../bom/bomTable';
import { downloadBlob, downloadPdf, layoutPdfPage, svgImage } from './exportImage';
import type { PdfImage, PdfPage } from './pdfWriter';

/** Print resolution: 200 dots to the inch, the sheets being drawn at 96. */
const SCALE = 200 / 96;

const fileName = (name: string): string =>
  `${name.replace(/[\\/:*?"<>|]/g, '-').trim() || 'circuit'} - Bill of materials`;

/** The bill of materials of the circuit on the canvas as PDF pages, A4. */
export async function bomPdfPages(
  name: string,
): Promise<Array<{ page: PdfPage; image: PdfImage }>> {
  const pages: Array<{ page: PdfPage; image: PdfImage }> = [];
  for (const svg of bomPages(name)) {
    const width = Number(svg.getAttribute('width'));
    const {
      width: w,
      height: h,
      imageRect,
    } = layoutPdfPage('a4', width / Number(svg.getAttribute('height')));
    const image = await svgImage(svg, SCALE);
    if (image)
      pages.push({ page: { width: w, height: h, imageRect, title: fileName(name) }, image });
  }
  return pages;
}

export async function saveBomPdf(name: string): Promise<void> {
  downloadPdf(fileName(name), await bomPdfPages(name));
}

export function saveBomCsv(name: string, format: TableFormat): void {
  const blob = new Blob([bomAsCsv(format)], { type: 'text/csv;charset=utf-8' });
  downloadBlob(blob, `${fileName(name)}.csv`);
}

import { PDFDocument } from '@cantoo/pdf-lib';
import { loadPdfLib, savePdf } from './pdfdoc.js';

/** Troca caracteres que a fonte padrão não consegue desenhar por "?". */
export function sanitizeText(text, font) {
  const set = new Set(font.getCharacterSet());
  return Array.from(text)
    .map((ch) => (set.has(ch.codePointAt(0)) ? ch : '?'))
    .join('');
}

/**
 * Aplica "stampPage" às páginas escolhidas e devolve os bytes.
 * stampPage(page, { doc, index, total }) — pode ser assíncrona.
 * Com previewIndex, gera um PDF só com aquela página (mais rápido).
 */
export async function stampPdf({ bytes, password, indices, stampPage, setup, previewIndex }) {
  const src = await loadPdfLib(bytes, password);
  const total = src.getPageCount();
  let doc = src;
  let targets = indices;
  if (previewIndex !== undefined) {
    doc = await PDFDocument.create();
    const [p] = await doc.copyPages(src, [previewIndex]);
    doc.addPage(p);
    targets = indices.includes(previewIndex) ? [0] : [];
  }
  const ctx = setup ? await setup(doc) : {};
  for (const i of targets) {
    const realIndex = previewIndex !== undefined ? previewIndex : i;
    await stampPage(doc.getPage(i), { doc, index: realIndex, total, ...ctx });
  }
  return previewIndex !== undefined ? doc.save() : savePdf(doc);
}

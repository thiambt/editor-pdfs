import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export { pdfjsLib };

/**
 * Abre um PDF com o pdf.js para renderização.
 * Os bytes são copiados porque o pdf.js transfere (e esvazia) o buffer recebido.
 */
export async function openPdfJs(bytes, password) {
  const task = pdfjsLib.getDocument({ data: bytes.slice(0), password });
  return task.promise;
}

/** Libera um documento do pdf.js (no pdf.js 6 isso é feito pela loadingTask). */
export function closePdfJs(doc) {
  if (!doc) return;
  try {
    const task = doc.loadingTask;
    if (task?.destroy) task.destroy();
    else doc.destroy?.();
  } catch {
    /* já liberado */
  }
}

/** Renderiza uma página em um canvas novo e devolve o canvas. */
export async function renderPageToCanvas(page, { scale = 1, rotation, background = 'white' } = {}) {
  const viewport = page.getViewport({
    scale,
    rotation: rotation === undefined ? page.rotate : rotation,
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  return canvas;
}

/** Gera uma miniatura (dataURL) da página, com largura máxima em px. */
export async function renderThumbnail(pdf, pageNumber, maxWidth = 180) {
  const page = await pdf.getPage(pageNumber);
  const base = page.getViewport({ scale: 1, rotation: 0 });
  const scale = (maxWidth / Math.max(base.width, base.height)) * (window.devicePixelRatio || 1);
  const canvas = await renderPageToCanvas(page, { scale, rotation: 0 });
  return { url: canvas.toDataURL('image/jpeg', 0.8), rotate: page.rotate || 0 };
}

export function isPasswordError(err) {
  return err && (err.name === 'PasswordException' || /password/i.test(err.message || ''));
}

import JSZip from 'jszip';

export function readFileBytes(file) {
  return file.arrayBuffer().then((b) => new Uint8Array(b));
}

export function baseName(name = 'documento') {
  return name.replace(/\.[^.]+$/, '');
}

export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function downloadPdf(bytes, filename) {
  downloadBlob(new Blob([bytes], { type: 'application/pdf' }), filename);
}

/** files: [{ name, data: Uint8Array | Blob }] */
export async function downloadZip(files, zipName) {
  const zip = new JSZip();
  for (const f of files) zip.file(f.name, f.data);
  const blob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(blob, zipName);
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export function dataUrlToBytes(dataUrl) {
  const b64 = dataUrl.split(',')[1];
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    img.src = src;
  });
}

/**
 * Converte qualquer imagem que o navegador consiga ler em PNG ou JPEG,
 * os dois formatos que o pdf-lib incorpora.
 */
export async function imageFileToEmbeddable(file) {
  const dataUrl = await readAsDataUrl(file);
  const img = await loadImage(dataUrl);
  if (file.type === 'image/jpeg' || file.type === 'image/png') {
    return { dataUrl, bytes: dataUrlToBytes(dataUrl), type: file.type === 'image/png' ? 'png' : 'jpg', width: img.naturalWidth, height: img.naturalHeight };
  }
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext('2d').drawImage(img, 0, 0);
  const png = c.toDataURL('image/png');
  return { dataUrl: png, bytes: dataUrlToBytes(png), type: 'png', width: img.naturalWidth, height: img.naturalHeight };
}

let idCounter = 0;
export function uid(prefix = 'id') {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

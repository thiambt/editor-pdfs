import { useState } from 'react';
import { RotateCw, Trash, Download } from 'lucide-react';
import { PDFDocument } from '@cantoo/pdf-lib';
import ToolShell, { ErrorBox, Spinner } from '../components/ToolShell.jsx';
import FileDrop from '../components/FileDrop.jsx';
import { useDragSort } from '../lib/useDragSort.js';
import { dataUrlToBytes, downloadPdf, imageFileToEmbeddable, loadImage, uid } from '../lib/files.js';
import { savePdf } from '../lib/pdfdoc.js';

const SIZES = {
  a4: { label: 'A4', size: [595.28, 841.89] },
  letter: { label: 'Carta', size: [612, 792] },
  fit: { label: 'Igual à imagem', size: null },
};
const MARGINS = { 0: 'Nenhuma', 20: 'Pequena', 50: 'Grande' };

async function rotatedImage(img) {
  if (!img.rotation) return img;
  const el = await loadImage(img.dataUrl);
  const swap = img.rotation % 180 !== 0;
  const c = document.createElement('canvas');
  c.width = swap ? el.naturalHeight : el.naturalWidth;
  c.height = swap ? el.naturalWidth : el.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((img.rotation * Math.PI) / 180);
  ctx.drawImage(el, -el.naturalWidth / 2, -el.naturalHeight / 2);
  const jpg = img.type === 'jpg';
  const url = c.toDataURL(jpg ? 'image/jpeg' : 'image/png', 0.92);
  return { ...img, bytes: dataUrlToBytes(url), width: c.width, height: c.height };
}

export default function ImagesToPdf({ tool }) {
  const [images, setImages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [pageSize, setPageSize] = useState('a4');
  const [orientation, setOrientation] = useState('auto');
  const [margin, setMargin] = useState(20);
  const [error, setError] = useState('');
  const drag = useDragSort(images, setImages);

  const add = async (files) => {
    setBusy(true);
    setError('');
    const added = [];
    const bad = [];
    for (const f of files) {
      try {
        added.push({ id: uid('img'), name: f.name, rotation: 0, ...(await imageFileToEmbeddable(f)) });
      } catch {
        bad.push(f.name);
      }
    }
    if (bad.length) setError(`Não foi possível ler: ${bad.join(', ')}`);
    setImages((l) => [...l, ...added]);
    setBusy(false);
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const doc = await PDFDocument.create();
      for (const raw of images) {
        const img = await rotatedImage(raw);
        const emb = img.type === 'jpg' ? await doc.embedJpg(img.bytes) : await doc.embedPng(img.bytes);
        let pw;
        let ph;
        if (pageSize === 'fit') {
          // 1 px = 0,75 pt (96 dpi), mais a margem.
          pw = img.width * 0.75 + margin * 2;
          ph = img.height * 0.75 + margin * 2;
        } else {
          [pw, ph] = SIZES[pageSize].size;
          const landscape = orientation === 'landscape' || (orientation === 'auto' && img.width > img.height);
          if (landscape) [pw, ph] = [ph, pw];
        }
        const page = doc.addPage([pw, ph]);
        const maxW = pw - margin * 2;
        const maxH = ph - margin * 2;
        const scale = Math.min(maxW / img.width, maxH / img.height, pageSize === 'fit' ? 0.75 : Infinity);
        const w = img.width * scale;
        const h = img.height * scale;
        page.drawImage(emb, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      }
      downloadPdf(await savePdf(doc), images.length === 1 ? `${images[0].name.replace(/\.[^.]+$/, '')}.pdf` : 'imagens.pdf');
    } catch (err) {
      setError(`Não foi possível gerar o PDF: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ToolShell tool={tool} wide={images.length > 0}>
      {!images.length && !busy && (
        <FileDrop multiple accept="image/*" onFiles={add} label="Selecionar imagens" hint="JPG, PNG, WEBP, GIF, BMP... ou arraste e solte aqui" />
      )}
      {busy && !images.length && <Spinner label="Lendo imagens..." />}
      <ErrorBox>{error}</ErrorBox>
      {images.length > 0 && (
        <>
          <div className="panel">
            <div className="form-grid">
              <div className="field">
                <label>Tamanho da página</label>
                <div className="segmented">
                  {Object.entries(SIZES).map(([k, v]) => (
                    <button key={k} className={pageSize === k ? 'active' : ''} onClick={() => setPageSize(k)}>{v.label}</button>
                  ))}
                </div>
              </div>
              {pageSize !== 'fit' && (
                <div className="field">
                  <label>Orientação</label>
                  <div className="segmented">
                    {[['auto', 'Automática'], ['portrait', 'Retrato'], ['landscape', 'Paisagem']].map(([k, l]) => (
                      <button key={k} className={orientation === k ? 'active' : ''} onClick={() => setOrientation(k)}>{l}</button>
                    ))}
                  </div>
                </div>
              )}
              <div className="field">
                <label>Margem</label>
                <div className="segmented">
                  {Object.entries(MARGINS).map(([k, l]) => (
                    <button key={k} className={margin === Number(k) ? 'active' : ''} onClick={() => setMargin(Number(k))}>{l}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <p className="muted">Arraste as imagens para mudar a ordem das páginas.</p>
          <div className="thumb-grid">
            {images.map((img, i) => (
              <div key={img.id} className={`thumb${drag.classFor(img)}`} {...drag.bind(img)}>
                <span className="thumb-badge">{i + 1}</span>
                <div className="thumb-img">
                  <img src={img.dataUrl} alt={img.name} style={{ transform: `rotate(${img.rotation}deg)` }} draggable={false} />
                </div>
                <span className="thumb-label">{img.name}</span>
                <div className="thumb-tools">
                  <button className="icon-btn" aria-label="Girar" title="Girar" onClick={() => setImages((l) => l.map((x) => (x.id === img.id ? { ...x, rotation: (x.rotation + 90) % 360 } : x)))}>
                    <RotateCw size={15} />
                  </button>
                  <button className="icon-btn" aria-label="Remover" title="Remover" onClick={() => setImages((l) => l.filter((x) => x.id !== img.id))}>
                    <Trash size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="sticky-actions">
            <FileDrop compact multiple accept="image/*" onFiles={add} label="Adicionar imagens" />
            <button className="btn ghost" onClick={() => setImages([])}>Recomeçar</button>
            <button className="btn primary big" onClick={save} disabled={busy}>
              <Download size={18} /> {busy ? 'Gerando...' : 'Converter em PDF'}
            </button>
          </div>
        </>
      )}
    </ToolShell>
  );
}

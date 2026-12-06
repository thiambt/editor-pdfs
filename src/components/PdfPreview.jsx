import { useEffect, useState } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { openPdfJs, renderPageToCanvas, closePdfJs } from '../lib/pdfjs.js';
import { Spinner } from './ToolShell.jsx';

/** Mostra uma página de um PDF (bytes) como imagem, com navegação. */
export default function PdfPreview({ bytes, page = 1, onPageChange, total, width = 520, label }) {
  const [url, setUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!bytes) return undefined;
    let cancelled = false;
    let doc = null;
    setBusy(true);
    (async () => {
      try {
        doc = await openPdfJs(bytes);
        const n = Math.min(Math.max(1, page), doc.numPages);
        const p = await doc.getPage(n);
        const vp = p.getViewport({ scale: 1 });
        const scale = (width / Math.max(vp.width, vp.height)) * (window.devicePixelRatio || 1);
        const canvas = await renderPageToCanvas(p, { scale });
        if (!cancelled) {
          setUrl(canvas.toDataURL('image/png'));
          setErr('');
        }
      } catch (e) {
        if (!cancelled) setErr(`Pré-visualização indisponível: ${e.message}`);
      } finally {
        if (!cancelled) setBusy(false);
        closePdfJs(doc);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bytes, page, width]);

  return (
    <div className="stack">
      <div className="row">
        <strong>{label || 'Pré-visualização'}</strong>
        <span className="spacer" />
        {total > 1 && onPageChange && (
          <>
            <button className="icon-btn" onClick={() => onPageChange(Math.max(1, page - 1))} disabled={page <= 1} aria-label="Página anterior">
              <ChevronUp size={18} />
            </button>
            <span className="muted small">
              {page} / {total}
            </span>
            <button className="icon-btn" onClick={() => onPageChange(Math.min(total, page + 1))} disabled={page >= total} aria-label="Próxima página">
              <ChevronDown size={18} />
            </button>
          </>
        )}
      </div>
      <div className="preview-box" style={{ opacity: busy ? 0.6 : 1 }}>
        {url ? <img src={url} alt="Pré-visualização da página" /> : <Spinner />}
      </div>
      {err && <p className="error-text small">{err}</p>}
    </div>
  );
}

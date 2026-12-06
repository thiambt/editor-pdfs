import { useState } from 'react';
import { Download } from 'lucide-react';
import { StandardFonts } from '@cantoo/pdf-lib';
import ToolShell, { ErrorBox } from '../components/ToolShell.jsx';
import PdfPicker from '../components/PdfPicker.jsx';
import PdfPreview from '../components/PdfPreview.jsx';
import { usePdfFile } from '../lib/usePdfFile.js';
import { useDebouncedPreview } from '../lib/useDebouncedPreview.js';
import { stampPdf, sanitizeText } from '../lib/stamp.js';
import { displayFrame, drawCenteredText } from '../lib/geometry.js';
import { hexToRgb } from '../lib/color.js';
import { parsePageSet } from '../lib/ranges.js';
import { baseName, downloadPdf } from '../lib/files.js';

const COLORS = ['#868e96', '#e03131', '#1c7ed6', '#2f9e44', '#000000'];

function makeStamp(o) {
  return {
    setup: async (doc) => ({ font: await doc.embedFont(o.bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica) }),
    stampPage: (page, { font }) => {
      const frame = displayFrame(page);
      const text = sanitizeText(o.text, font);
      const opts = { font, size: o.fontSize, angle: o.angle, color: hexToRgb(o.color), opacity: o.opacity };
      if (o.mode === 'center') {
        drawCenteredText(page, frame, text, { u: frame.width / 2, v: frame.height / 2, ...opts });
        return;
      }
      const tw = font.widthOfTextAtSize(text, o.fontSize);
      const stepX = tw + o.fontSize * 3;
      const stepY = o.fontSize * 5;
      const reach = Math.hypot(frame.width, frame.height);
      let row = 0;
      for (let v = frame.height / 2 - reach; v <= frame.height / 2 + reach; v += stepY, row++) {
        const shift = row % 2 ? stepX / 2 : 0;
        for (let u = frame.width / 2 - reach + shift; u <= frame.width / 2 + reach; u += stepX) {
          // Gira a grade em torno do centro para acompanhar o ângulo do texto.
          const a = (o.angle * Math.PI) / 180;
          const du = u - frame.width / 2;
          const dv = v - frame.height / 2;
          const cu = frame.width / 2 + du * Math.cos(a) - dv * Math.sin(a);
          const cv = frame.height / 2 + du * Math.sin(a) + dv * Math.cos(a);
          if (cu < -tw || cu > frame.width + tw || cv < -tw || cv > frame.height + tw) continue;
          drawCenteredText(page, frame, text, { u: cu, v: cv, ...opts });
        }
      }
    },
  };
}

export default function Watermark({ tool }) {
  const loader = usePdfFile();
  const { pdf } = loader;
  const [o, setO] = useState({ text: 'CONFIDENCIAL', fontSize: 60, color: '#868e96', opacity: 0.3, angle: 45, mode: 'center', bold: true, pages: '' });
  const [previewPage, setPreviewPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (v) => setO((s) => ({ ...s, [k]: v }));

  const indices = () => parsePageSet(o.pages, pdf.numPages);

  const preview = useDebouncedPreview(
    async () => {
      if (!pdf || !o.text.trim()) return null;
      return stampPdf({ bytes: pdf.bytes, password: pdf.password, indices: indices(), previewIndex: previewPage - 1, ...makeStamp(o) });
    },
    [pdf, o, previewPage],
  );

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      if (!o.text.trim()) throw new Error('Digite o texto da marca d’água.');
      const bytes = await stampPdf({ bytes: pdf.bytes, password: pdf.password, indices: indices(), ...makeStamp(o) });
      downloadPdf(bytes, `${baseName(pdf.name)}-marca-dagua.pdf`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ToolShell tool={tool} wide={Boolean(pdf)}>
      <PdfPicker loader={loader} />
      {pdf && (
        <div className="two-cols">
          <div className="panel">
            <div className="field">
              <label>Texto</label>
              <input className="input" value={o.text} onChange={(e) => set('text')(e.target.value)} />
            </div>
            <div className="field">
              <label>Disposição</label>
              <div className="segmented">
                <button className={o.mode === 'center' ? 'active' : ''} onClick={() => set('mode')('center')}>Centralizada</button>
                <button className={o.mode === 'tile' ? 'active' : ''} onClick={() => set('mode')('tile')}>Repetida (mosaico)</button>
              </div>
            </div>
            <div className="field">
              <label>Tamanho <span className="muted">{o.fontSize} pt</span></label>
              <input type="range" min={12} max={160} value={o.fontSize} onChange={(e) => set('fontSize')(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Ângulo <span className="muted">{o.angle}°</span></label>
              <input type="range" min={-90} max={90} step={5} value={o.angle} onChange={(e) => set('angle')(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Opacidade <span className="muted">{Math.round(o.opacity * 100)}%</span></label>
              <input type="range" min={0.05} max={1} step={0.05} value={o.opacity} onChange={(e) => set('opacity')(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Cor</label>
              <div className="color-row">
                {COLORS.map((c) => (
                  <button key={c} className={`swatch${o.color === c ? ' active' : ''}`} style={{ background: c }} onClick={() => set('color')(c)} aria-label={`Cor ${c}`} />
                ))}
                <input type="color" value={o.color} onChange={(e) => set('color')(e.target.value)} />
              </div>
            </div>
            <label className="check">
              <input type="checkbox" checked={o.bold} onChange={(e) => set('bold')(e.target.checked)} /> Negrito
            </label>
            <div className="field">
              <label>Páginas</label>
              <input className="input" placeholder={`Todas (1-${pdf.numPages})`} value={o.pages} onChange={(e) => set('pages')(e.target.value)} />
            </div>
            <ErrorBox>{error || preview.error}</ErrorBox>
            <button className="btn primary big" onClick={save} disabled={saving}>
              <Download size={18} /> {saving ? 'Aplicando...' : 'Aplicar e baixar'}
            </button>
          </div>
          <div className="panel" style={{ position: 'sticky', top: 'calc(var(--header-h) + 16px)' }}>
            <PdfPreview bytes={preview.bytes} total={pdf.numPages} page={previewPage} onPageChange={setPreviewPage} label={`Pré-visualização · página ${previewPage}`} />
          </div>
        </div>
      )}
    </ToolShell>
  );
}

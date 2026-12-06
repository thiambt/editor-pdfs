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

const FORMATS = [
  ['{n}', '1'],
  ['Página {n}', 'Página 1'],
  ['{n} de {total}', '1 de 10'],
  ['Página {n} de {total}', 'Página 1 de 10'],
  ['- {n} -', '- 1 -'],
];

const POSITIONS = ['top-left', 'top-center', 'top-right', null, null, null, 'bottom-left', 'bottom-center', 'bottom-right'];

function makeStamp(o, indices) {
  const order = new Map(indices.map((idx, k) => [idx, k]));
  return {
    setup: async (doc) => ({ font: await doc.embedFont(StandardFonts.Helvetica) }),
    stampPage: (page, { font, index }) => {
      const frame = displayFrame(page);
      const k = order.get(index) ?? 0;
      const n = o.start + k;
      const totalShown = o.start + indices.length - 1;
      const text = sanitizeText(o.format.replace('{n}', n).replace('{total}', totalShown), font);
      const [vert, horiz] = o.position.split('-');
      const w = font.widthOfTextAtSize(text, o.fontSize);
      const u = horiz === 'left' ? o.margin + w / 2 : horiz === 'right' ? frame.width - o.margin - w / 2 : frame.width / 2;
      const v = vert === 'top' ? frame.height - o.margin - o.fontSize / 2 : o.margin + o.fontSize / 2;
      drawCenteredText(page, frame, text, { u, v, font, size: o.fontSize, color: hexToRgb(o.color) });
    },
  };
}

export default function PageNumbers({ tool }) {
  const loader = usePdfFile();
  const { pdf } = loader;
  const [o, setO] = useState({ position: 'bottom-center', format: '{n}', start: 1, fontSize: 11, color: '#000000', margin: 28, pages: '', skipFirst: false });
  const [previewPage, setPreviewPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (v) => setO((s) => ({ ...s, [k]: v }));

  const indices = () => {
    let list = parsePageSet(o.pages, pdf.numPages);
    if (o.skipFirst) list = list.filter((i) => i !== 0);
    return list;
  };

  const preview = useDebouncedPreview(
    async () => {
      if (!pdf) return null;
      const idx = indices();
      return stampPdf({ bytes: pdf.bytes, password: pdf.password, indices: idx, previewIndex: previewPage - 1, ...makeStamp(o, idx) });
    },
    [pdf, o, previewPage],
  );

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const idx = indices();
      const bytes = await stampPdf({ bytes: pdf.bytes, password: pdf.password, indices: idx, ...makeStamp(o, idx) });
      downloadPdf(bytes, `${baseName(pdf.name)}-numerado.pdf`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const isCustom = !FORMATS.some(([f]) => f === o.format);

  return (
    <ToolShell tool={tool} wide={Boolean(pdf)}>
      <PdfPicker loader={loader} />
      {pdf && (
        <div className="two-cols">
          <div className="panel">
            <div className="field">
              <label>Posição</label>
              <div className="position-grid">
                {POSITIONS.map((p, i) =>
                  p ? (
                    <button key={p} className={o.position === p ? 'active' : ''} onClick={() => set('position')(p)} aria-label={p} title={p.replace('top', 'topo').replace('bottom', 'rodapé').replace('left', 'esquerda').replace('right', 'direita').replace('center', 'centro')}>
                      <span />
                    </button>
                  ) : (
                    <div key={i} />
                  ),
                )}
              </div>
            </div>
            <div className="field">
              <label>Formato</label>
              <select className="input" value={isCustom ? 'custom' : o.format} onChange={(e) => set('format')(e.target.value === 'custom' ? 'Pág. {n}' : e.target.value)}>
                {FORMATS.map(([f, ex]) => (
                  <option key={f} value={f}>{ex}</option>
                ))}
                <option value="custom">Personalizado...</option>
              </select>
              {isCustom && (
                <>
                  <input className="input" value={o.format} onChange={(e) => set('format')(e.target.value)} />
                  <span className="muted small">Use {'{n}'} para o número e {'{total}'} para o total.</span>
                </>
              )}
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Começar em</label>
                <input className="input" type="number" min={0} value={o.start} onChange={(e) => set('start')(parseInt(e.target.value, 10) || 0)} />
              </div>
              <div className="field">
                <label>Tamanho</label>
                <input className="input" type="number" min={6} max={48} value={o.fontSize} onChange={(e) => set('fontSize')(Math.max(6, parseInt(e.target.value, 10) || 11))} />
              </div>
            </div>
            <div className="field">
              <label>Distância da borda <span className="muted">{o.margin} pt</span></label>
              <input type="range" min={10} max={80} value={o.margin} onChange={(e) => set('margin')(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Cor</label>
              <input type="color" value={o.color} onChange={(e) => set('color')(e.target.value)} />
            </div>
            <div className="field">
              <label>Páginas a numerar</label>
              <input className="input" placeholder={`Todas (1-${pdf.numPages})`} value={o.pages} onChange={(e) => set('pages')(e.target.value)} />
            </div>
            <label className="check">
              <input type="checkbox" checked={o.skipFirst} onChange={(e) => set('skipFirst')(e.target.checked)} /> Não numerar a primeira página (capa)
            </label>
            <ErrorBox>{error || preview.error}</ErrorBox>
            <button className="btn primary big" onClick={save} disabled={saving}>
              <Download size={18} /> {saving ? 'Numerando...' : 'Numerar e baixar'}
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

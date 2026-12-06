import { useState } from 'react';
import { Download } from 'lucide-react';
import { PDFDocument } from '@cantoo/pdf-lib';
import ToolShell, { ErrorBox } from '../components/ToolShell.jsx';
import PdfPicker from '../components/PdfPicker.jsx';
import PageThumb from '../components/PageThumb.jsx';
import { usePdfFile } from '../lib/usePdfFile.js';
import { loadPdfLib, savePdf } from '../lib/pdfdoc.js';
import { parseRangeGroups } from '../lib/ranges.js';
import { baseName, downloadPdf, downloadZip } from '../lib/files.js';

const MODES = [
  ['ranges', 'Por intervalos'],
  ['every', 'A cada N páginas'],
  ['each', 'Uma página por arquivo'],
  ['pick', 'Extrair páginas escolhidas'],
];

function describe(group) {
  const a = group[0] + 1;
  const b = group[group.length - 1] + 1;
  return a === b ? `p${a}` : `p${a}-${b}`;
}

export default function Split({ tool }) {
  const loader = usePdfFile();
  const { pdf } = loader;
  const [mode, setMode] = useState('ranges');
  const [rangeText, setRangeText] = useState('');
  const [every, setEvery] = useState(2);
  const [picked, setPicked] = useState(new Set());
  const [merge, setMerge] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const groups = () => {
    const n = pdf.numPages;
    if (mode === 'ranges') return parseRangeGroups(rangeText, n);
    if (mode === 'every') {
      const size = Math.max(1, parseInt(every, 10) || 1);
      const out = [];
      for (let i = 0; i < n; i += size) out.push([...Array(Math.min(size, n - i)).keys()].map((k) => i + k));
      return out;
    }
    if (mode === 'each') return [...Array(n).keys()].map((i) => [i]);
    if (!picked.size) throw new Error('Clique nas miniaturas para escolher as páginas.');
    return [[...picked].sort((a, b) => a - b)];
  };

  let preview = '';
  if (pdf) {
    try {
      const g = groups();
      const files = mode === 'ranges' && merge ? 1 : g.length;
      preview = `Serão gerados ${files} ${files === 1 ? 'arquivo' : 'arquivos'}.`;
    } catch (err) {
      preview = mode === 'ranges' && !rangeText.trim() ? '' : err.message;
    }
  }

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      let g = groups();
      if (mode === 'ranges' && merge) g = [g.flat()];
      const src = await loadPdfLib(pdf.bytes, pdf.password);
      const name = baseName(pdf.name);
      const outputs = [];
      for (const group of g) {
        const out = await PDFDocument.create();
        const pages = await out.copyPages(src, group);
        pages.forEach((p) => out.addPage(p));
        outputs.push({ name: `${name}-${mode === 'pick' || (mode === 'ranges' && merge) ? 'extraido' : describe(group)}.pdf`, data: await savePdf(out) });
      }
      if (outputs.length === 1) downloadPdf(outputs[0].data, outputs[0].name);
      else await downloadZip(outputs, `${name}-dividido.zip`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ToolShell tool={tool} wide={mode === 'pick' && Boolean(pdf)}>
      <PdfPicker loader={loader} />
      {pdf && (
        <>
          <div className="panel">
            <div className="segmented">
              {MODES.map(([id, label]) => (
                <button key={id} className={mode === id ? 'active' : ''} onClick={() => setMode(id)}>
                  {label}
                </button>
              ))}
            </div>
            {mode === 'ranges' && (
              <div className="stack">
                <div className="field">
                  <label>Intervalos (cada intervalo vira um arquivo)</label>
                  <input
                    className="input"
                    value={rangeText}
                    onChange={(e) => setRangeText(e.target.value)}
                    placeholder={`Ex.: 1-3, 4-${Math.max(4, pdf.numPages)}`}
                    autoFocus
                  />
                </div>
                <label className="check">
                  <input type="checkbox" checked={merge} onChange={(e) => setMerge(e.target.checked)} />
                  Juntar todos os intervalos em um único PDF
                </label>
              </div>
            )}
            {mode === 'every' && (
              <div className="field" style={{ maxWidth: 220 }}>
                <label>Páginas por arquivo</label>
                <input className="input" type="number" min={1} max={pdf.numPages} value={every} onChange={(e) => setEvery(e.target.value)} />
              </div>
            )}
            {mode === 'each' && <p className="muted">Cada uma das {pdf.numPages} páginas será salva em um PDF separado (baixados juntos em um .zip).</p>}
            {mode === 'pick' && (
              <>
                <div className="row">
                  <span className="muted">{picked.size} página(s) escolhida(s). As páginas escolhidas formam um novo PDF.</span>
                  <span className="spacer" />
                  <button className="btn ghost small" onClick={() => setPicked(new Set([...Array(pdf.numPages).keys()]))}>Todas</button>
                  <button className="btn ghost small" onClick={() => setPicked(new Set())}>Nenhuma</button>
                </div>
                <div className="thumb-grid">
                  {[...Array(pdf.numPages).keys()].map((i) => (
                    <div
                      key={i}
                      className={`thumb${picked.has(i) ? ' selected' : ''}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        const next = new Set(picked);
                        if (next.has(i)) next.delete(i);
                        else next.add(i);
                        setPicked(next);
                      }}
                    >
                      <span className="thumb-badge">{i + 1}</span>
                      <input type="checkbox" className="thumb-check" checked={picked.has(i)} readOnly tabIndex={-1} />
                      <PageThumb doc={pdf.doc} pageNumber={i + 1} />
                    </div>
                  ))}
                </div>
              </>
            )}
            {preview && <p className={preview.startsWith('Serão') ? 'muted' : 'error-text'}>{preview}</p>}
          </div>
          <ErrorBox>{error}</ErrorBox>
          <div className="sticky-actions">
            <button className="btn primary big" onClick={save} disabled={saving}>
              <Download size={18} /> {saving ? 'Dividindo...' : 'Dividir e baixar'}
            </button>
          </div>
        </>
      )}
    </ToolShell>
  );
}

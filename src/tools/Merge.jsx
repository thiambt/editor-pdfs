import { useState } from 'react';
import { ChevronUp, ChevronDown, X, Download, GripVertical } from 'lucide-react';
import { PDFDocument } from '@cantoo/pdf-lib';
import ToolShell, { ErrorBox, Spinner } from '../components/ToolShell.jsx';
import FileDrop from '../components/FileDrop.jsx';
import PageThumb from '../components/PageThumb.jsx';
import MultiPdfPrompt from '../components/MultiPdfPrompt.jsx';
import { useMultiPdf } from '../lib/useMultiPdf.js';
import { moveItem } from '../lib/useDragSort.js';
import { loadPdfLib, savePdf } from '../lib/pdfdoc.js';
import { parsePageSet } from '../lib/ranges.js';
import { downloadPdf, formatBytes } from '../lib/files.js';

export default function Merge({ tool }) {
  const multi = useMultiPdf();
  const { sources, setSources } = multi;
  const [ranges, setRanges] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dragIdx, setDragIdx] = useState(null);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const out = await PDFDocument.create();
      for (const s of sources) {
        let indices;
        try {
          indices = parsePageSet(ranges[s.id], s.numPages);
        } catch (err) {
          throw new Error(`${s.name}: ${err.message}`);
        }
        const doc = await loadPdfLib(s.bytes, s.password);
        const copied = await out.copyPages(doc, indices);
        copied.forEach((p) => out.addPage(p));
      }
      downloadPdf(await savePdf(out), 'pdfs-combinados.pdf');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const total = sources.reduce((n, s) => {
    try {
      return n + parsePageSet(ranges[s.id], s.numPages).length;
    } catch {
      return n;
    }
  }, 0);

  return (
    <ToolShell tool={tool}>
      <MultiPdfPrompt prompt={multi.prompt} />
      {!sources.length && !multi.busy && <FileDrop multiple onFiles={multi.addFiles} label="Selecionar PDFs" hint="Escolha dois ou mais arquivos" />}
      {multi.busy && <Spinner label="Lendo arquivos..." />}
      <ErrorBox>{multi.errors.join(' ')}</ErrorBox>

      {sources.length > 0 && (
        <>
          <p className="muted">Arraste as linhas ou use as setas para definir a ordem. Deixe “Páginas” vazio para incluir o arquivo inteiro.</p>
          <div className="file-list">
            {sources.map((s, i) => (
              <div
                key={s.id}
                className="file-row"
                draggable
                onDragStart={() => setDragIdx(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx === null || dragIdx === i) return;
                  setSources((list) => moveItem(list, dragIdx, i - dragIdx));
                  setDragIdx(null);
                }}
                onDragEnd={() => setDragIdx(null)}
                style={{ opacity: dragIdx === i ? 0.4 : 1 }}
              >
                <GripVertical size={18} className="muted" style={{ cursor: 'grab' }} />
                <div style={{ width: 52 }}>
                  <PageThumb doc={s.doc} pageNumber={1} maxWidth={60} />
                </div>
                <div className="info">
                  <strong>{s.name}</strong>
                  <span>
                    {s.numPages} páginas · {formatBytes(s.size)}
                  </span>
                </div>
                <input
                  className="input"
                  style={{ width: 150 }}
                  placeholder="Páginas: ex. 1-3, 5"
                  value={ranges[s.id] || ''}
                  onChange={(e) => setRanges((r) => ({ ...r, [s.id]: e.target.value }))}
                  aria-label={`Páginas de ${s.name}`}
                />
                <button className="icon-btn" onClick={() => setSources((l) => moveItem(l, i, -1))} disabled={i === 0} aria-label="Mover para cima">
                  <ChevronUp size={18} />
                </button>
                <button className="icon-btn" onClick={() => setSources((l) => moveItem(l, i, 1))} disabled={i === sources.length - 1} aria-label="Mover para baixo">
                  <ChevronDown size={18} />
                </button>
                <button className="icon-btn" onClick={() => multi.removeSource(s.id)} aria-label="Remover">
                  <X size={18} />
                </button>
              </div>
            ))}
          </div>
          <ErrorBox>{error}</ErrorBox>
          <div className="sticky-actions">
            <FileDrop compact multiple onFiles={multi.addFiles} label="Adicionar mais PDFs" />
            <span className="muted">Resultado: {total} páginas</span>
            <button className="btn primary big" onClick={save} disabled={saving || sources.length < 2}>
              <Download size={18} /> {saving ? 'Juntando...' : sources.length < 2 ? 'Adicione mais um PDF' : 'Juntar e baixar'}
            </button>
          </div>
        </>
      )}
    </ToolShell>
  );
}

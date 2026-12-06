import { useState } from 'react';
import { Download } from 'lucide-react';
import ToolShell, { ErrorBox, SuccessBox } from '../components/ToolShell.jsx';
import PdfPicker from '../components/PdfPicker.jsx';
import { usePdfFile } from '../lib/usePdfFile.js';
import { renderPageToCanvas } from '../lib/pdfjs.js';
import { parsePageSet } from '../lib/ranges.js';
import { baseName, canvasToBlob, downloadBlob, downloadZip } from '../lib/files.js';

const DPIS = [72, 150, 200, 300];

export default function PdfToImages({ tool }) {
  const loader = usePdfFile();
  const { pdf } = loader;
  const [format, setFormat] = useState('png');
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(0.9);
  const [rangeText, setRangeText] = useState('');
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const run = async () => {
    setError('');
    setDone('');
    let indices;
    try {
      indices = parsePageSet(rangeText, pdf.numPages);
    } catch (err) {
      setError(err.message);
      return;
    }
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const ext = format === 'png' ? 'png' : 'jpg';
    const name = baseName(pdf.name);
    const files = [];
    try {
      for (let k = 0; k < indices.length; k++) {
        setProgress({ done: k, total: indices.length });
        const page = await pdf.doc.getPage(indices[k] + 1);
        const canvas = await renderPageToCanvas(page, { scale: dpi / 72 });
        const blob = await canvasToBlob(canvas, mime, format === 'jpg' ? quality : undefined);
        canvas.width = 0;
        canvas.height = 0;
        const pad = String(indices.length > 99 ? 3 : 2);
        files.push({ name: `${name}-pagina-${String(indices[k] + 1).padStart(Number(pad), '0')}.${ext}`, data: blob });
      }
      setProgress({ done: indices.length, total: indices.length });
      if (files.length === 1) downloadBlob(files[0].data, files[0].name);
      else await downloadZip(files, `${name}-imagens.zip`);
      setDone(`${files.length} ${files.length === 1 ? 'imagem gerada' : 'imagens geradas'}.`);
    } catch (err) {
      setError(`Falha ao converter: ${err.message}`);
    } finally {
      setProgress(null);
    }
  };

  return (
    <ToolShell tool={tool}>
      <PdfPicker loader={loader} />
      {pdf && (
        <>
          <div className="panel">
            <div className="form-grid">
              <div className="field">
                <label>Formato</label>
                <div className="segmented">
                  <button className={format === 'png' ? 'active' : ''} onClick={() => setFormat('png')}>PNG</button>
                  <button className={format === 'jpg' ? 'active' : ''} onClick={() => setFormat('jpg')}>JPG</button>
                </div>
              </div>
              <div className="field">
                <label>Resolução</label>
                <div className="segmented">
                  {DPIS.map((d) => (
                    <button key={d} className={dpi === d ? 'active' : ''} onClick={() => setDpi(d)}>{d} dpi</button>
                  ))}
                </div>
              </div>
              {format === 'jpg' && (
                <div className="field">
                  <label>
                    Qualidade <span className="muted">{Math.round(quality * 100)}%</span>
                  </label>
                  <input type="range" min={0.4} max={1} step={0.05} value={quality} onChange={(e) => setQuality(parseFloat(e.target.value))} />
                </div>
              )}
              <div className="field">
                <label>Páginas</label>
                <input className="input" placeholder={`Todas (1-${pdf.numPages})`} value={rangeText} onChange={(e) => setRangeText(e.target.value)} />
              </div>
            </div>
            <p className="muted small">PNG mantém a nitidez de textos; JPG gera arquivos menores para fotos. 300 dpi é qualidade de impressão.</p>
          </div>
          {progress && (
            <div className="stack">
              <div className="progress">
                <span style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </div>
              <span className="muted small">Convertendo página {Math.min(progress.done + 1, progress.total)} de {progress.total}...</span>
            </div>
          )}
          <ErrorBox>{error}</ErrorBox>
          <SuccessBox>{done}</SuccessBox>
          <div className="sticky-actions">
            <button className="btn primary big" onClick={run} disabled={Boolean(progress)}>
              <Download size={18} /> {progress ? 'Convertendo...' : 'Converter e baixar'}
            </button>
          </div>
        </>
      )}
    </ToolShell>
  );
}

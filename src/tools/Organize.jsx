import { useState } from 'react';
import { RotateCw, RotateCcw, Copy, Trash, FilePlus, Download } from 'lucide-react';
import { PDFDocument, degrees } from '@cantoo/pdf-lib';
import ToolShell, { ErrorBox, Spinner } from '../components/ToolShell.jsx';
import FileDrop from '../components/FileDrop.jsx';
import PageThumb from '../components/PageThumb.jsx';
import MultiPdfPrompt from '../components/MultiPdfPrompt.jsx';
import { useMultiPdf } from '../lib/useMultiPdf.js';
import { useDragSort } from '../lib/useDragSort.js';
import { loadPdfLib, savePdf } from '../lib/pdfdoc.js';
import { baseName, downloadPdf, uid } from '../lib/files.js';

const A4 = [595.28, 841.89];

export default function Organize({ tool }) {
  const multi = useMultiPdf();
  const [pages, setPages] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [lastClicked, setLastClicked] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const drag = useDragSort(pages, setPages, { selected });
  const srcById = Object.fromEntries(multi.sources.map((s) => [s.id, s]));

  const add = async (files) => {
    const added = await multi.addFiles(files);
    setPages((p) => [
      ...p,
      ...added.flatMap((s) => Array.from({ length: s.numPages }, (_, i) => ({ id: uid('p'), src: s.id, index: i, rotation: 0 }))),
    ]);
  };

  const click = (e, page, idx) => {
    const next = new Set(e.ctrlKey || e.metaKey || e.shiftKey ? selected : []);
    if (e.shiftKey && lastClicked !== null) {
      const from = pages.findIndex((p) => p.id === lastClicked);
      const [a, b] = from < idx ? [from, idx] : [idx, from];
      for (let i = a; i <= b; i++) next.add(pages[i].id);
    } else if (next.has(page.id) && (e.ctrlKey || e.metaKey)) {
      next.delete(page.id);
    } else {
      next.add(page.id);
    }
    setSelected(next);
    setLastClicked(page.id);
  };

  const targets = (id) => (id && !selected.has(id) ? new Set([id]) : selected);

  const rotate = (delta, id) => {
    const t = targets(id);
    setPages((ps) => ps.map((p) => (t.has(p.id) ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p)));
  };

  const remove = (id) => {
    const t = targets(id);
    setPages((ps) => ps.filter((p) => !t.has(p.id)));
    setSelected(new Set([...selected].filter((x) => !t.has(x))));
  };

  const duplicate = (id) => {
    const t = targets(id);
    setPages((ps) => ps.flatMap((p) => (t.has(p.id) ? [p, { ...p, id: uid('p') }] : [p])));
  };

  const insertBlank = () => {
    const ids = pages.map((p) => p.id);
    const lastSel = ids.reduce((acc, id, i) => (selected.has(id) ? i : acc), -1);
    const at = lastSel >= 0 ? lastSel + 1 : pages.length;
    const blank = { id: uid('p'), blank: true, rotation: 0 };
    setPages((ps) => [...ps.slice(0, at), blank, ...ps.slice(at)]);
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const out = await PDFDocument.create();
      const libDocs = new Map();
      let lastSize = A4;
      for (const p of pages) {
        if (p.blank) {
          const page = out.addPage(lastSize);
          if (p.rotation) page.setRotation(degrees(p.rotation));
          continue;
        }
        const src = srcById[p.src];
        if (!libDocs.has(src.id)) libDocs.set(src.id, await loadPdfLib(src.bytes, src.password));
        const [copied] = await out.copyPages(libDocs.get(src.id), [p.index]);
        const base = copied.getRotation().angle || 0;
        copied.setRotation(degrees((((base + p.rotation) % 360) + 360) % 360));
        const { width, height } = copied.getSize();
        lastSize = [width, height];
        out.addPage(copied);
      }
      const bytes = await savePdf(out);
      const name = multi.sources.length === 1 ? `${baseName(multi.sources[0].name)}-organizado.pdf` : 'documento-organizado.pdf';
      downloadPdf(bytes, name);
    } catch (err) {
      console.error(err);
      setError(`Não foi possível gerar o PDF: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const hasSel = selected.size > 0;

  return (
    <ToolShell tool={tool} wide>
      <MultiPdfPrompt prompt={multi.prompt} />
      {!pages.length && !multi.busy && (
        <FileDrop multiple onFiles={add} label="Selecionar PDFs" hint="Você pode escolher vários arquivos; as páginas de todos aparecem juntas" />
      )}
      {multi.busy && <Spinner label="Lendo arquivos..." />}
      <ErrorBox>{multi.errors.join(' ')}</ErrorBox>

      {pages.length > 0 && (
        <>
          <div className="panel">
            <div className="row">
              <span className="muted">
                {pages.length} {pages.length === 1 ? 'página' : 'páginas'}
                {hasSel ? ` · ${selected.size} selecionada(s)` : ' · clique para selecionar, Ctrl/Shift para várias, arraste para reordenar'}
              </span>
              <span className="spacer" />
              <button className="btn ghost small" onClick={() => rotate(-90)} disabled={!hasSel}>
                <RotateCcw size={15} /> Girar
              </button>
              <button className="btn ghost small" onClick={() => rotate(90)} disabled={!hasSel}>
                <RotateCw size={15} /> Girar
              </button>
              <button className="btn ghost small" onClick={() => duplicate()} disabled={!hasSel}>
                <Copy size={15} /> Duplicar
              </button>
              <button className="btn danger small" onClick={() => remove()} disabled={!hasSel}>
                <Trash size={15} /> Excluir
              </button>
              <button className="btn ghost small" onClick={insertBlank}>
                <FilePlus size={15} /> Página em branco
              </button>
              <button className="btn ghost small" onClick={() => setSelected(hasSel ? new Set() : new Set(pages.map((p) => p.id)))}>
                {hasSel ? 'Limpar seleção' : 'Selecionar todas'}
              </button>
            </div>
            {multi.sources.length > 1 && (
              <div className="row small">
                {multi.sources.map((s) => (
                  <span key={s.id} className="row">
                    <span className="file-badge" style={{ position: 'static', background: s.color }} /> {s.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="thumb-grid">
            {pages.map((p, i) => {
              const src = srcById[p.src];
              return (
                <div
                  key={p.id}
                  className={`thumb${selected.has(p.id) ? ' selected' : ''}${drag.classFor(p)}`}
                  onClick={(e) => click(e, p, i)}
                  {...drag.bind(p)}
                >
                  <span className="thumb-badge">{i + 1}</span>
                  {src && multi.sources.length > 1 && <span className="file-badge" style={{ background: src.color }} title={src.name} />}
                  {p.blank ? (
                    <div className="thumb-img">
                      <div className="thumb-blank" style={{ transform: `rotate(${p.rotation}deg)` }}>em branco</div>
                    </div>
                  ) : (
                    <PageThumb doc={src.doc} pageNumber={p.index + 1} rotation={p.rotation} />
                  )}
                  <span className="thumb-label">{p.blank ? 'Página em branco' : `${src.name} · p. ${p.index + 1}`}</span>
                  <div className="thumb-tools" onClick={(e) => e.stopPropagation()}>
                    <button className="icon-btn" title="Girar à esquerda" aria-label="Girar à esquerda" onClick={() => rotate(-90, p.id)}>
                      <RotateCcw size={15} />
                    </button>
                    <button className="icon-btn" title="Girar à direita" aria-label="Girar à direita" onClick={() => rotate(90, p.id)}>
                      <RotateCw size={15} />
                    </button>
                    <button className="icon-btn" title="Duplicar" aria-label="Duplicar" onClick={() => duplicate(p.id)}>
                      <Copy size={15} />
                    </button>
                    <button className="icon-btn" title="Excluir" aria-label="Excluir" onClick={() => remove(p.id)}>
                      <Trash size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <ErrorBox>{error}</ErrorBox>
          <div className="sticky-actions">
            <FileDrop compact multiple onFiles={add} label="Adicionar mais PDFs" />
            <button
              className="btn ghost"
              onClick={() => {
                setPages([]);
                setSelected(new Set());
                multi.clear();
              }}
            >
              Recomeçar
            </button>
            <button className="btn primary big" onClick={save} disabled={saving || !pages.length}>
              <Download size={18} /> {saving ? 'Gerando...' : 'Baixar PDF'}
            </button>
          </div>
        </>
      )}
    </ToolShell>
  );
}

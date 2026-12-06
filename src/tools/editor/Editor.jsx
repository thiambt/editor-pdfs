import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MousePointer2,
  Type,
  Pen,
  Highlighter,
  Square,
  Circle,
  Minus,
  Eraser,
  ImagePlus,
  Signature,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Download,
  X,
} from 'lucide-react';
import ToolShell, { Spinner, ErrorBox } from '../../components/ToolShell.jsx';
import PdfPicker from '../../components/PdfPicker.jsx';
import { usePdfFile } from '../../lib/usePdfFile.js';
import { baseName, dataUrlToBytes, downloadPdf, imageFileToEmbeddable, uid } from '../../lib/files.js';
import { useHistory } from './useHistory.js';
import { DEFAULT_STYLES } from './styles.js';
import PageView from './PageView.jsx';
import PropertiesPanel from './PropertiesPanel.jsx';
import SignatureModal from './SignatureModal.jsx';
import { exportAnnotatedPdf } from './exportPdf.js';

const TOOLBAR = [
  { id: 'select', label: 'Selecionar e mover', icon: MousePointer2, key: 'v' },
  { id: 'text', label: 'Texto', icon: Type, key: 't' },
  { id: 'draw', label: 'Desenho livre', icon: Pen, key: 'd' },
  { id: 'highlight', label: 'Marca-texto', icon: Highlighter, key: 'h' },
  { id: 'rect', label: 'Retângulo', icon: Square, key: 'r' },
  { id: 'ellipse', label: 'Elipse', icon: Circle, key: 'e' },
  { id: 'line', label: 'Linha', icon: Minus, key: 'l' },
  { id: 'whiteout', label: 'Corretivo (cobrir área)', icon: Eraser, key: 'w' },
];

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

function isTyping(target) {
  return target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

export default function Editor({ tool: toolDef }) {
  const loader = usePdfFile();
  const { pdf } = loader;
  const signMode = toolDef.id === 'assinar';

  const [viewports, setViewports] = useState(null);
  const hist = useHistory([]);
  const annotations = hist.value;
  const [tool, setTool] = useState('select');
  const [selectedId, setSelectedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [styles, setStyles] = useState(DEFAULT_STYLES);
  const [currentPage, setCurrentPage] = useState(0);
  const [signOpen, setSignOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);
  const pageEls = useRef([]);
  const imageInput = useRef(null);
  const newTextBefore = useRef(null);

  // Carrega as dimensões de todas as páginas ao abrir o arquivo.
  useEffect(() => {
    if (!pdf) {
      setViewports(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const list = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.doc.getPage(i);
        list.push(page.getViewport({ scale: 1 }));
      }
      if (cancelled) return;
      hist.reset([]);
      setSelectedId(null);
      setEditingId(null);
      setViewports(list);
      const maxW = Math.max(...list.map((v) => v.width));
      // O painel lateral só fica ao lado das páginas em telas largas.
      const sidePanel = window.innerWidth > 860 ? 270 : 0;
      const avail = (scrollRef.current?.clientWidth || window.innerWidth - sidePanel) - 48;
      setZoom(Math.max(0.25, Math.min(1.5, Math.floor((avail / maxW) * 20) / 20)));
      if (signMode) setSignOpen(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdf]);

  // Aviso ao sair com alterações não salvas.
  useEffect(() => {
    if (!annotations.length) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [annotations.length]);

  const selected = annotations.find((a) => a.id === selectedId) || null;

  const select = useCallback((id) => {
    setSelectedId(id);
    if (!id) setEditingId(null);
  }, []);

  const addAnnotation = useCallback(
    (ann, { edit = false, keepTool = false } = {}) => {
      if (edit) {
        newTextBefore.current = hist.getValue();
        hist.preview((list) => [...list, ann]);
        setEditingId(ann.id);
      } else {
        hist.apply((list) => [...list, ann]);
      }
      setSelectedId(ann.id);
      if (!keepTool && ann.type !== 'text') setTool('select');
    },
    [hist],
  );

  const commitText = useCallback(
    (id, text) => {
      const isNew = newTextBefore.current;
      newTextBefore.current = null;
      setEditingId(null);
      if (!text.trim()) {
        const remove = (list) => list.filter((a) => a.id !== id);
        if (isNew) hist.preview(remove);
        else hist.apply(remove);
        setSelectedId(null);
        return;
      }
      const update = (list) => list.map((a) => (a.id === id && a.text !== text ? { ...a, text } : a));
      if (isNew) {
        hist.preview(update);
        hist.checkpoint(isNew);
      } else {
        hist.apply(update);
      }
    },
    [hist],
  );

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    hist.apply((list) => list.filter((a) => a.id !== selectedId));
    setSelectedId(null);
    setEditingId(null);
  }, [hist, selectedId]);

  const duplicateSelected = () => {
    if (!selected) return;
    const copy = { ...selected, id: uid('a') };
    const d = 14;
    if (copy.type === 'line') Object.assign(copy, { x1: copy.x1 + d, y1: copy.y1 + d, x2: copy.x2 + d, y2: copy.y2 + d });
    else if (copy.type === 'draw') copy.points = copy.points.map(([x, y]) => [x + d, y + d]);
    else Object.assign(copy, { x: copy.x + d, y: copy.y + d });
    hist.apply((list) => [...list, copy]);
    setSelectedId(copy.id);
  };

  const changeProps = (patch) => {
    const type = selected ? selected.type : tool;
    setStyles((s) => ({ ...s, [type]: { ...s[type], ...patch } }));
    if (selected) hist.apply((list) => list.map((a) => (a.id === selected.id ? { ...a, ...patch } : a)));
  };

  const placeImage = (img, type) => {
    const page = Math.min(currentPage, viewports.length - 1);
    const vp = viewports[page];
    const maxW = type === 'signature' ? Math.min(180, vp.width * 0.4) : Math.min(300, vp.width * 0.6);
    const w = Math.min(maxW, img.width);
    const h = (w * img.height) / img.width;
    const el = pageEls.current[page];
    const sc = scrollRef.current;
    let y = (vp.height - h) / 2;
    if (el && sc) {
      // Centraliza na parte visível da página.
      const visibleMid = (sc.scrollTop + sc.clientHeight / 2 - el.offsetTop) / zoom;
      y = Math.max(0, Math.min(vp.height - h, visibleMid - h / 2));
    }
    addAnnotation({
      id: uid('a'),
      type,
      page,
      x: (vp.width - w) / 2,
      y,
      w,
      h,
      src: img.dataUrl,
      bytes: img.bytes,
      imgType: img.type,
      ...styles[type],
    });
  };

  const onImageFile = async (file) => {
    try {
      placeImage(await imageFileToEmbeddable(file), 'image');
    } catch (err) {
      setError(err.message);
    }
  };

  const save = async () => {
    document.activeElement?.blur();
    setSaving(true);
    setError('');
    try {
      // Aguarda o commit de um texto em edição.
      await new Promise((r) => setTimeout(r, 30));
      const bytes = await exportAnnotatedPdf({
        bytes: pdf.bytes,
        password: pdf.password,
        annotations: hist.getValue(),
        viewports,
      });
      downloadPdf(bytes, `${baseName(pdf.name)}-${signMode ? 'assinado' : 'editado'}.pdf`);
    } catch (err) {
      console.error(err);
      setError(`Não foi possível gerar o PDF: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const zoomStep = (dir) => {
    const idx = ZOOMS.findIndex((z) => z >= zoom - 0.001);
    const next = dir > 0 ? ZOOMS.find((z) => z > zoom + 0.001) : [...ZOOMS].reverse().find((z) => z < zoom - 0.001);
    setZoom(next ?? ZOOMS[idx] ?? zoom);
  };

  // Atalhos de teclado
  useEffect(() => {
    if (!viewports) return undefined;
    const onKey = (e) => {
      if (isTyping(e.target) || signOpen) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) hist.redo();
        else hist.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        hist.redo();
        return;
      }
      if (mod) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        deleteSelected();
        return;
      }
      if (e.key === 'Escape') {
        setSelectedId(null);
        setTool('select');
        return;
      }
      if (selectedId && e.key.startsWith('Arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        hist.apply((list) =>
          list.map((a) => {
            if (a.id !== selectedId) return a;
            if (a.type === 'line') return { ...a, x1: a.x1 + dx, y1: a.y1 + dy, x2: a.x2 + dx, y2: a.y2 + dy };
            if (a.type === 'draw') return { ...a, points: a.points.map(([x, y]) => [x + dx, y + dy]) };
            return { ...a, x: a.x + dx, y: a.y + dy };
          }),
        );
        return;
      }
      const t = TOOLBAR.find((b) => b.key === e.key.toLowerCase());
      if (t) {
        setTool(t.id);
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewports, hist, selectedId, deleteSelected, signOpen]);

  const registerRef = useCallback((i, el) => {
    pageEls.current[i] = el;
  }, []);

  const onScroll = () => {
    const sc = scrollRef.current;
    if (!sc) return;
    const mark = sc.scrollTop + sc.clientHeight / 3;
    let page = 0;
    pageEls.current.forEach((el, i) => {
      if (el && el.offsetTop <= mark) page = i;
    });
    setCurrentPage(page);
  };

  const byPage = useMemo(() => {
    const map = new Map();
    for (const a of annotations) {
      if (!map.has(a.page)) map.set(a.page, []);
      map.get(a.page).push(a);
    }
    return map;
  }, [annotations]);

  const ctx = {
    zoom,
    tool,
    styles,
    selectedId,
    editingId,
    hist,
    select,
    setEditing: (id) => {
      setSelectedId(id);
      setEditingId(id);
    },
    setTool,
    setCurrentPage,
    addAnnotation,
    commitText,
  };

  if (!pdf || !viewports) {
    return (
      <ToolShell tool={toolDef}>
        <PdfPicker loader={loader} hint="ou arraste e solte aqui · o arquivo é processado só no seu navegador" />
        {pdf && !viewports && <Spinner label="Preparando páginas..." />}
      </ToolShell>
    );
  }

  const EMPTY = [];
  const propsType = selected ? selected.type : tool;
  const propsValues = selected || styles[tool];

  return (
    <div className="editor">
      <div className="editor-toolbar">
        <div className="tb-group">
          {TOOLBAR.map((b) => {
            const Icon = b.icon;
            return (
              <button
                key={b.id}
                className={`tb-btn${tool === b.id ? ' active' : ''}`}
                title={`${b.label} (${b.key.toUpperCase()})`}
                aria-label={b.label}
                onClick={() => {
                  setTool(b.id);
                  setSelectedId(null);
                }}
              >
                <Icon size={18} />
              </button>
            );
          })}
          <span className="tb-sep" />
          <button className="tb-btn" title="Inserir imagem" aria-label="Inserir imagem" onClick={() => imageInput.current.click()}>
            <ImagePlus size={18} />
          </button>
          <button className={`tb-btn sign${signMode ? ' highlight' : ''}`} title="Inserir assinatura" onClick={() => setSignOpen(true)}>
            <Signature size={18} /> <span>Assinar</span>
          </button>
          <input
            ref={imageInput}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              if (e.target.files[0]) onImageFile(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </div>
        <div className="tb-group">
          <button className="tb-btn" onClick={hist.undo} disabled={!hist.canUndo} title="Desfazer (Ctrl+Z)" aria-label="Desfazer">
            <Undo2 size={18} />
          </button>
          <button className="tb-btn" onClick={hist.redo} disabled={!hist.canRedo} title="Refazer (Ctrl+Y)" aria-label="Refazer">
            <Redo2 size={18} />
          </button>
          <span className="tb-sep" />
          <button className="tb-btn" onClick={() => zoomStep(-1)} title="Diminuir zoom" aria-label="Diminuir zoom">
            <ZoomOut size={18} />
          </button>
          <span className="zoom-label">{Math.round(zoom * 100)}%</span>
          <button className="tb-btn" onClick={() => zoomStep(1)} title="Aumentar zoom" aria-label="Aumentar zoom">
            <ZoomIn size={18} />
          </button>
          <span className="tb-sep" />
          <span className="page-indicator">
            Página {currentPage + 1} de {viewports.length}
          </span>
        </div>
        <div className="tb-group">
          <button
            className="btn ghost small"
            onClick={() => {
              if (!annotations.length || window.confirm('Descartar as alterações e fechar este arquivo?')) loader.reset();
            }}
          >
            <X size={16} /> Fechar
          </button>
          <button className="btn primary" onClick={save} disabled={saving}>
            <Download size={16} /> {saving ? 'Gerando...' : 'Baixar PDF'}
          </button>
        </div>
      </div>
      <ErrorBox>{error}</ErrorBox>
      <div className="editor-body">
        <div className="editor-scroll" ref={scrollRef} onScroll={onScroll}>
          <div className="pages">
            {viewports.map((vp, i) => (
              <PageView
                key={i}
                index={i}
                pdfDoc={pdf.doc}
                vp={vp}
                anns={byPage.get(i) || EMPTY}
                ctx={ctx}
                registerRef={registerRef}
              />
            ))}
          </div>
        </div>
        <PropertiesPanel
          type={propsType}
          values={propsValues}
          selected={Boolean(selected)}
          onChange={changeProps}
          onDelete={deleteSelected}
          onDuplicate={duplicateSelected}
        />
      </div>
      {signOpen && (
        <SignatureModal
          onClose={() => setSignOpen(false)}
          onSelect={(sig) => {
            setSignOpen(false);
            placeImage({ dataUrl: sig.dataUrl, bytes: dataUrlToBytes(sig.dataUrl), type: 'png', width: sig.width, height: sig.height }, 'signature');
          }}
        />
      )}
    </div>
  );
}

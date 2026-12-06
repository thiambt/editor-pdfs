import { memo, useEffect, useRef, useState } from 'react';
import { FONT_FAMILIES, LINE_HEIGHT, BOX_TYPES, hasItalic } from './styles.js';
import { uid } from '../../lib/files.js';

const MAX_CANVAS_SIDE = 4096;

/** Acompanha um arrasto com o ponteiro; dx/dy já vêm em unidades da página. */
function startDrag(e, zoom, onMove, onEnd) {
  e.preventDefault();
  e.stopPropagation();
  const sx = e.clientX;
  const sy = e.clientY;
  let moved = false;
  const move = (ev) => {
    const dx = (ev.clientX - sx) / zoom;
    const dy = (ev.clientY - sy) / zoom;
    if (!moved && Math.abs(dx) + Math.abs(dy) < 2 / zoom) return;
    moved = true;
    onMove(dx, dy, ev);
  };
  const up = (ev) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    onEnd?.(moved, ev);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

function moveAnn(a, dx, dy) {
  if (a.type === 'line') return { ...a, x1: a.x1 + dx, y1: a.y1 + dy, x2: a.x2 + dx, y2: a.y2 + dy };
  if (a.type === 'draw') return { ...a, points: a.points.map(([x, y]) => [x + dx, y + dy]) };
  return { ...a, x: a.x + dx, y: a.y + dy };
}

function strokeBox(ann) {
  const pts = ann.type === 'line' ? [[ann.x1, ann.y1], [ann.x2, ann.y2]] : ann.points;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const pad = ann.strokeWidth / 2 + 6;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  return { minX, minY, w: Math.max(...xs) + pad - minX, h: Math.max(...ys) + pad - minY };
}

function EditableText({ ann, onCommit }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.innerText = ann.text || '';
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    if (ann.text) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={ref}
      className="ann-text-edit"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') ref.current.blur();
        e.stopPropagation();
      }}
      onBlur={() => onCommit(ref.current.innerText.replace(/\n$/, ''))}
    />
  );
}

function AnnotationView({ ann, ctx, draft = false }) {
  const { zoom, selectedId, editingId, hist } = ctx;
  const selected = !draft && ann.id === selectedId;
  const editing = !draft && ann.id === editingId;

  const onPointerDown = (e) => {
    if (draft || ctx.tool !== 'select' || e.button !== 0) return;
    ctx.select(ann.id);
    const before = hist.getValue();
    startDrag(
      e,
      zoom,
      (dx, dy) => hist.preview(() => before.map((a) => (a.id === ann.id ? moveAnn(ann, dx, dy) : a))),
      (moved) => moved && hist.checkpoint(before),
    );
  };

  const onResize = (e) => {
    const before = hist.getValue();
    const keepRatio = ann.type === 'image' || ann.type === 'signature';
    const ratio = ann.h / ann.w;
    startDrag(
      e,
      zoom,
      (dx, dy, ev) => {
        let w = Math.max(8, ann.w + dx);
        let h = Math.max(8, ann.h + dy);
        if (keepRatio !== ev.shiftKey) h = w * ratio;
        hist.preview(() => before.map((a) => (a.id === ann.id ? { ...a, w, h } : a)));
      },
      (moved) => moved && hist.checkpoint(before),
    );
  };

  const onEndpoint = (which) => (e) => {
    const before = hist.getValue();
    startDrag(
      e,
      zoom,
      (dx, dy) =>
        hist.preview(() =>
          before.map((a) =>
            a.id === ann.id
              ? which === 1
                ? { ...a, x1: ann.x1 + dx, y1: ann.y1 + dy }
                : { ...a, x2: ann.x2 + dx, y2: ann.y2 + dy }
              : a,
          ),
        ),
      (moved) => moved && hist.checkpoint(before),
    );
  };

  const cls = `ann ann-${ann.type}${selected ? ' selected' : ''}${draft ? ' draft' : ''}`;

  if (ann.type === 'text') {
    const fam = FONT_FAMILIES[ann.fontFamily] || FONT_FAMILIES.Helvetica;
    return (
      <div
        className={cls}
        style={{
          left: ann.x,
          top: ann.y,
          fontFamily: fam.css,
          fontSize: ann.fontSize,
          lineHeight: LINE_HEIGHT,
          fontWeight: ann.bold ? 700 : 400,
          fontStyle: ann.italic && hasItalic(ann.fontFamily) ? 'italic' : 'normal',
          color: ann.color,
        }}
        onPointerDown={
          editing
            ? undefined
            : (e) => {
                if (ctx.tool === 'text' && !draft) {
                  e.preventDefault();
                  e.stopPropagation();
                  ctx.setEditing(ann.id);
                  return;
                }
                onPointerDown(e);
              }
        }
        onDoubleClick={(e) => {
          e.stopPropagation();
          ctx.setEditing(ann.id);
        }}
      >
        {editing ? <EditableText ann={ann} onCommit={(text) => ctx.commitText(ann.id, text)} /> : ann.text || ' '}
      </div>
    );
  }

  if (ann.type === 'line' || ann.type === 'draw') {
    const b = strokeBox(ann);
    const common = {
      stroke: ann.color,
      strokeWidth: ann.strokeWidth,
      strokeOpacity: ann.opacity,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      fill: 'none',
    };
    const pointsAttr = ann.type === 'draw' ? ann.points.map((p) => p.join(',')).join(' ') : null;
    return (
      <svg
        className={cls}
        style={{ left: b.minX, top: b.minY, width: b.w, height: b.h }}
        viewBox={`${b.minX} ${b.minY} ${b.w} ${b.h}`}
      >
        {ann.type === 'line' ? (
          <>
            <line x1={ann.x1} y1={ann.y1} x2={ann.x2} y2={ann.y2} {...common} />
            <line className="hit" x1={ann.x1} y1={ann.y1} x2={ann.x2} y2={ann.y2} strokeWidth={Math.max(12, ann.strokeWidth + 8)} onPointerDown={onPointerDown} />
          </>
        ) : (
          <>
            <polyline points={pointsAttr} {...common} />
            <polyline className="hit" points={pointsAttr} fill="none" strokeWidth={Math.max(12, ann.strokeWidth + 8)} onPointerDown={onPointerDown} />
          </>
        )}
        {selected && ann.type === 'draw' && (
          <rect className="sel-box" x={b.minX + 1} y={b.minY + 1} width={b.w - 2} height={b.h - 2} />
        )}
        {selected && ann.type === 'line' && (
          <>
            <circle className="end-handle" cx={ann.x1} cy={ann.y1} r={6 / zoom} onPointerDown={onEndpoint(1)} />
            <circle className="end-handle" cx={ann.x2} cy={ann.y2} r={6 / zoom} onPointerDown={onEndpoint(2)} />
          </>
        )}
      </svg>
    );
  }

  // Tipos de caixa
  const style = { left: ann.x, top: ann.y, width: ann.w, height: ann.h };
  let inner = null;
  if (ann.type === 'rect' || ann.type === 'ellipse') {
    Object.assign(style, {
      border: `${ann.strokeWidth}px solid ${ann.strokeWidth ? ann.color : 'transparent'}`,
      background: ann.fill || 'transparent',
      opacity: ann.opacity,
      borderRadius: ann.type === 'ellipse' ? '50%' : 0,
    });
  } else if (ann.type === 'highlight') {
    Object.assign(style, { background: ann.color, opacity: ann.opacity });
  } else if (ann.type === 'whiteout') {
    style.background = ann.color;
  } else if (ann.type === 'image' || ann.type === 'signature') {
    style.opacity = ann.opacity;
    inner = <img src={ann.src} alt="" draggable={false} />;
  }
  return (
    <div className={cls} style={style} onPointerDown={onPointerDown}>
      {inner}
      {selected && BOX_TYPES.has(ann.type) && (
        <span className="resize-handle" style={{ transform: `scale(${1 / zoom})` }} onPointerDown={onResize} />
      )}
    </div>
  );
}

function PageView({ index, pdfDoc, vp, anns, ctx, registerRef }) {
  const { zoom, tool } = ctx;
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    registerRef(index, wrapRef.current);
    const obs = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      root: wrapRef.current.closest('.editor-scroll'),
      rootMargin: '1200px 0px',
    });
    obs.observe(wrapRef.current);
    return () => obs.disconnect();
  }, [index, registerRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!visible) {
      canvas.width = 0;
      canvas.height = 0;
      return undefined;
    }
    let task = null;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const page = await pdfDoc.getPage(index + 1);
      if (cancelled) return;
      const dpr = window.devicePixelRatio || 1;
      const scale = Math.min(zoom * dpr, MAX_CANVAS_SIDE / Math.max(vp.width, vp.height));
      const viewport = page.getViewport({ scale });
      const off = document.createElement('canvas');
      off.width = Math.floor(viewport.width);
      off.height = Math.floor(viewport.height);
      task = page.render({ canvasContext: off.getContext('2d'), canvas: off, viewport });
      try {
        await task.promise;
        if (cancelled) return;
        canvas.width = off.width;
        canvas.height = off.height;
        canvas.getContext('2d').drawImage(off, 0, 0);
      } catch {
        /* renderização cancelada */
      }
    }, 80);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      task?.cancel();
    };
  }, [visible, zoom, pdfDoc, index, vp]);

  const local = (e) => {
    const r = overlayRef.current.getBoundingClientRect();
    return [(e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom];
  };

  const onOverlayDown = (e) => {
    if (e.button !== 0) return;
    if (ctx.editingId) {
      // O primeiro clique fora só encerra a edição do texto.
      document.activeElement?.blur();
      return;
    }
    const [x, y] = local(e);
    const style = ctx.styles[tool] || {};
    ctx.setCurrentPage(index);

    if (tool === 'select') {
      ctx.select(null);
      return;
    }
    if (tool === 'text') {
      e.preventDefault();
      const ann = { id: uid('a'), type: 'text', page: index, x, y: y - style.fontSize * 0.6, text: '', ...style };
      ctx.addAnnotation(ann, { edit: true });
      return;
    }
    if (tool === 'draw') {
      const points = [[x, y]];
      setDraft({ id: 'draft', type: 'draw', page: index, points, ...style });
      startDrag(
        e,
        zoom,
        (dx, dy) => {
          const p = [x + dx, y + dy];
          const last = points[points.length - 1];
          if (Math.hypot(p[0] - last[0], p[1] - last[1]) * zoom < 1.5) return;
          points.push(p);
          setDraft((d) => d && { ...d, points: [...points] });
        },
        () => {
          setDraft(null);
          if (points.length < 2) points.push([x + 0.5, y + 0.5]);
          ctx.addAnnotation({ id: uid('a'), type: 'draw', page: index, points, ...style }, { keepTool: true });
        },
      );
      return;
    }
    if (tool === 'line') {
      setDraft({ id: 'draft', type: 'line', page: index, x1: x, y1: y, x2: x, y2: y, ...style });
      let end = [x + 140, y];
      startDrag(
        e,
        zoom,
        (dx, dy) => {
          end = [x + dx, y + dy];
          setDraft((d) => d && { ...d, x2: end[0], y2: end[1] });
        },
        () => {
          setDraft(null);
          ctx.addAnnotation({ id: uid('a'), type: 'line', page: index, x1: x, y1: y, x2: end[0], y2: end[1], ...style });
        },
      );
      return;
    }
    if (['rect', 'ellipse', 'highlight', 'whiteout'].includes(tool)) {
      const box = (dx, dy) => ({
        x: Math.min(x, x + dx),
        y: Math.min(y, y + dy),
        w: Math.abs(dx),
        h: Math.abs(dy),
      });
      setDraft({ id: 'draft', type: tool, page: index, ...box(0, 0), ...style });
      let last = { dx: 0, dy: 0 };
      startDrag(
        e,
        zoom,
        (dx, dy) => {
          last = { dx, dy };
          setDraft((d) => d && { ...d, ...box(dx, dy) });
        },
        () => {
          setDraft(null);
          let b = box(last.dx, last.dy);
          if (b.w < 4 || b.h < 4) {
            const def = { rect: [140, 90], ellipse: [140, 90], highlight: [180, 22], whiteout: [140, 40] }[tool];
            b = { x: x - def[0] / 2, y: y - def[1] / 2, w: def[0], h: def[1] };
          }
          ctx.addAnnotation({ id: uid('a'), type: tool, page: index, ...b, ...style });
        },
      );
    }
  };

  return (
    <div className="page-wrap" ref={wrapRef} data-page={index} style={{ width: vp.width * zoom, height: vp.height * zoom }}>
      <canvas ref={canvasRef} className="page-canvas" style={{ width: vp.width * zoom, height: vp.height * zoom }} />
      <div
        ref={overlayRef}
        className={`page-overlay tool-${tool}`}
        style={{ width: vp.width, height: vp.height, transform: `scale(${zoom})` }}
        onPointerDown={onOverlayDown}
      >
        {anns.map((a) => (
          <AnnotationView key={a.id} ann={a} ctx={ctx} />
        ))}
        {draft && <AnnotationView ann={draft} ctx={ctx} draft />}
      </div>
      <span className="page-number">{index + 1}</span>
    </div>
  );
}

export default memo(PageView);

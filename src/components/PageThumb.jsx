import { useEffect, useRef, useState } from 'react';
import { renderThumbnail } from '../lib/pdfjs.js';

const cache = new WeakMap();

/** Miniatura de uma página, renderizada só quando fica visível. */
export default function PageThumb({ doc, pageNumber, rotation = 0, maxWidth = 160 }) {
  const ref = useRef(null);
  const [thumb, setThumb] = useState(() => cache.get(doc)?.get(pageNumber) || null);

  useEffect(() => {
    if (thumb || !doc) return undefined;
    let cancelled = false;
    const obs = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        obs.disconnect();
        try {
          const t = await renderThumbnail(doc, pageNumber, maxWidth);
          if (!cache.has(doc)) cache.set(doc, new Map());
          cache.get(doc).set(pageNumber, t);
          if (!cancelled) setThumb(t);
        } catch {
          /* documento fechado */
        }
      },
      { rootMargin: '300px' },
    );
    obs.observe(ref.current);
    return () => {
      cancelled = true;
      obs.disconnect();
    };
  }, [doc, pageNumber, thumb, maxWidth]);

  const total = ((thumb?.rotate || 0) + rotation) % 360;
  return (
    <div className="thumb-img" ref={ref}>
      {thumb ? (
        <img src={thumb.url} alt={`Página ${pageNumber}`} style={{ transform: `rotate(${total}deg)` }} draggable={false} />
      ) : (
        <div className="thumb-blank">…</div>
      )}
    </div>
  );
}

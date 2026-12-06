import { useEffect, useRef, useState } from 'react';
import { Trash } from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import FileDrop from '../../components/FileDrop.jsx';
import { readAsDataUrl, loadImage } from '../../lib/files.js';

const STORAGE_KEY = 'editorpdf.assinaturas';
const INK = ['#000000', '#1c3f94', '#c92a2a'];
// Dancing Script e Caveat vêm com o site; as outras dependem do sistema.
const SCRIPT_FONTS = [
  { label: 'Dancing Script', css: '"Dancing Script", cursive' },
  { label: 'Caveat', css: '"Caveat", cursive' },
  { label: 'Cursiva do sistema', css: '"Segoe Script", "Brush Script MT", "Dancing Script", cursive' },
  { label: 'Formal', css: '"Playfair Display", "Palatino Linotype", Georgia, serif' },
];

export function loadSavedSignatures() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveSignature(dataUrl) {
  const list = [dataUrl, ...loadSavedSignatures().filter((s) => s !== dataUrl)].slice(0, 6);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* armazenamento cheio: ignora */
  }
}

/** Recorta as bordas transparentes de um canvas e devolve um PNG. */
function trimCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const pad = 6;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d').drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

function DrawPad({ color, padRef }) {
  const drawing = useRef(null);

  useEffect(() => {
    const c = padRef.current;
    const dpr = window.devicePixelRatio || 1;
    const rect = c.getBoundingClientRect();
    c.width = rect.width * dpr;
    c.height = rect.height * dpr;
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, [padRef]);

  const pos = (e) => {
    const r = padRef.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  return (
    <canvas
      ref={padRef}
      className="sign-pad"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drawing.current = pos(e);
        const ctx = padRef.current.getContext('2d');
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(drawing.current[0], drawing.current[1], 1.3, 0, Math.PI * 2);
        ctx.fill();
      }}
      onPointerMove={(e) => {
        if (!drawing.current) return;
        const p = pos(e);
        const ctx = padRef.current.getContext('2d');
        const pressure = e.pressure && e.pointerType === 'pen' ? e.pressure : 0.5;
        ctx.lineWidth = 1.6 + pressure * 2.4;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(drawing.current[0], drawing.current[1]);
        ctx.lineTo(p[0], p[1]);
        ctx.stroke();
        drawing.current = p;
      }}
      onPointerUp={() => (drawing.current = null)}
      onPointerCancel={() => (drawing.current = null)}
    />
  );
}

export default function SignatureModal({ onClose, onSelect }) {
  const saved = loadSavedSignatures();
  const [tab, setTab] = useState(saved.length ? 'salvas' : 'desenhar');
  const [color, setColor] = useState(INK[0]);
  const [typed, setTyped] = useState('');
  const [font, setFont] = useState(0);
  const [upload, setUpload] = useState(null);
  const [removeBg, setRemoveBg] = useState(true);
  const [remember, setRemember] = useState(true);
  const [savedList, setSavedList] = useState(saved);
  const [error, setError] = useState('');
  const padRef = useRef(null);

  const finish = async (dataUrl, store = remember) => {
    if (!dataUrl) {
      setError('Crie a assinatura antes de continuar.');
      return;
    }
    const img = await loadImage(dataUrl);
    if (store) saveSignature(dataUrl);
    onSelect({ dataUrl, width: img.naturalWidth, height: img.naturalHeight });
  };

  const confirm = async () => {
    setError('');
    if (tab === 'desenhar') {
      finish(trimCanvas(padRef.current));
    } else if (tab === 'digitar') {
      if (!typed.trim()) return setError('Digite seu nome.');
      const size = 96;
      try {
        await document.fonts.load(`${size}px ${SCRIPT_FONTS[font].css}`, typed);
      } catch {
        /* usa a fonte de reserva */
      }
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d');
      ctx.font = `${size}px ${SCRIPT_FONTS[font].css}`;
      const w = Math.ceil(ctx.measureText(typed).width) + 40;
      c.width = w;
      c.height = size * 1.8;
      const ctx2 = c.getContext('2d');
      ctx2.font = `${size}px ${SCRIPT_FONTS[font].css}`;
      ctx2.fillStyle = color;
      ctx2.textBaseline = 'middle';
      ctx2.fillText(typed, 20, c.height / 2);
      finish(trimCanvas(c));
    } else if (tab === 'imagem') {
      if (!upload) return setError('Escolha uma imagem da sua assinatura.');
      const img = await loadImage(upload);
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      if (removeBg) {
        const d = ctx.getImageData(0, 0, c.width, c.height);
        for (let i = 0; i < d.data.length; i += 4) {
          const lum = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2];
          if (lum > 200) d.data[i + 3] = 0;
          else if (lum > 150) d.data[i + 3] = Math.round(d.data[i + 3] * ((200 - lum) / 50));
        }
        ctx.putImageData(d, 0, 0);
      }
      finish(trimCanvas(c) || c.toDataURL('image/png'));
    }
  };

  const tabs = [
    ...(savedList.length ? [['salvas', 'Salvas']] : []),
    ['desenhar', 'Desenhar'],
    ['digitar', 'Digitar'],
    ['imagem', 'Enviar imagem'],
  ];

  return (
    <Modal
      title="Criar assinatura"
      onClose={onClose}
      width={620}
      footer={
        tab !== 'salvas' && (
          <>
            <label className="check">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Lembrar neste navegador
            </label>
            <span className="spacer" />
            <button className="btn ghost" onClick={onClose}>Cancelar</button>
            <button className="btn primary" onClick={confirm}>Usar assinatura</button>
          </>
        )
      }
    >
      <div className="tabs">
        {tabs.map(([id, label]) => (
          <button key={id} className={`tab${tab === id ? ' active' : ''}`} onClick={() => { setTab(id); setError(''); }}>
            {label}
          </button>
        ))}
      </div>

      {tab !== 'salvas' && tab !== 'imagem' && (
        <div className="ink-row">
          Cor:
          {INK.map((c) => (
            <button
              key={c}
              className={`swatch${color === c ? ' active' : ''}`}
              style={{ background: c }}
              onClick={() => setColor(c)}
              aria-label={`Cor ${c}`}
            />
          ))}
        </div>
      )}

      {tab === 'salvas' && (
        <div className="saved-signs">
          {savedList.map((s) => (
            <div key={s} className="saved-sign">
              <button className="saved-sign-pick" onClick={() => finish(s, false)} title="Usar esta assinatura">
                <img src={s} alt="Assinatura salva" />
              </button>
              <button
                className="icon-btn"
                title="Apagar"
                aria-label="Apagar assinatura salva"
                onClick={() => {
                  const next = savedList.filter((x) => x !== s);
                  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                  setSavedList(next);
                  if (!next.length) setTab('desenhar');
                }}
              >
                <Trash size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'desenhar' && (
        <div className="stack">
          <DrawPad color={color} padRef={padRef} />
          <div className="row">
            <span className="muted">Desenhe com o mouse, o dedo ou uma caneta.</span>
            <span className="spacer" />
            <button
              className="btn ghost small"
              onClick={() => {
                const c = padRef.current;
                c.getContext('2d').clearRect(0, 0, c.width, c.height);
              }}
            >
              Limpar
            </button>
          </div>
        </div>
      )}

      {tab === 'digitar' && (
        <div className="stack">
          <input className="input" autoFocus placeholder="Seu nome" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <div className="font-options">
            {SCRIPT_FONTS.map((f, i) => (
              <button
                key={f.label}
                className={`font-option${font === i ? ' active' : ''}`}
                style={{ fontFamily: f.css, color }}
                onClick={() => setFont(i)}
              >
                {typed || 'Sua assinatura'}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'imagem' && (
        <div className="stack">
          {upload ? (
            <div className="upload-preview">
              <img src={upload} alt="Pré-visualização" />
              <button className="btn ghost small" onClick={() => setUpload(null)}>Trocar imagem</button>
            </div>
          ) : (
            <FileDrop
              accept="image/*"
              label="Selecionar imagem"
              hint="Foto ou digitalização da sua assinatura em papel branco"
              onFiles={async (f) => setUpload(await readAsDataUrl(f[0]))}
            />
          )}
          <label className="check">
            <input type="checkbox" checked={removeBg} onChange={(e) => setRemoveBg(e.target.checked)} />
            Remover fundo branco
          </label>
        </div>
      )}

      {error && <p className="error-text">{error}</p>}
    </Modal>
  );
}

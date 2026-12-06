import { Copy, Trash, Bold, Italic } from 'lucide-react';
import { FONT_FAMILIES, FONT_GROUPS, TYPE_LABELS, FEMININE_TYPES, hasItalic, cssFont } from './styles.js';

const SWATCHES = {
  default: ['#000000', '#495057', '#e03131', '#1c7ed6', '#2f9e44', '#f08c00', '#7048e8', '#ffffff'],
  highlight: ['#ffe066', '#8ce99a', '#ffa8a8', '#74c0fc', '#e599f7'],
};

function ColorField({ label, value, onChange, palette = SWATCHES.default }) {
  return (
    <div className="field">
      <label>{label}</label>
      <div className="color-row">
        {palette.map((c) => (
          <button
            key={c}
            className={`swatch${value?.toLowerCase() === c ? ' active' : ''}`}
            style={{ background: c }}
            onClick={() => onChange(c)}
            aria-label={`Cor ${c}`}
            title={c}
          />
        ))}
        <input type="color" value={value || '#000000'} onChange={(e) => onChange(e.target.value)} title="Outra cor" />
      </div>
    </div>
  );
}

function RangeField({ label, value, min, max, step = 1, onChange, format = (v) => v }) {
  return (
    <div className="field">
      <label>
        {label} <span className="muted">{format(value)}</span>
      </label>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
    </div>
  );
}

const pct = (v) => `${Math.round(v * 100)}%`;

export default function PropertiesPanel({ type, values, selected, onChange, onDelete, onDuplicate }) {
  if (!type || type === 'select') {
    return (
      <aside className="props">
        <h4>Propriedades</h4>
        <p className="muted">
          Escolha uma ferramenta na barra acima ou clique em um item já adicionado para alterar cor, tamanho e outras
          opções.
        </p>
        <div className="tips">
          <strong>Atalhos</strong>
          <span><kbd>Ctrl</kbd>+<kbd>Z</kbd> desfazer · <kbd>Ctrl</kbd>+<kbd>Y</kbd> refazer</span>
          <span><kbd>Delete</kbd> excluir item selecionado</span>
          <span><kbd>Setas</kbd> mover item (com <kbd>Shift</kbd>, 10×)</span>
          <span>Clique duplo em um texto para editá-lo</span>
          <span><kbd>Shift</kbd> ao redimensionar imagem solta a proporção</span>
        </div>
      </aside>
    );
  }

  const set = (k) => (v) => onChange({ [k]: v });

  return (
    <aside className="props">
      <h4>
        {selected
          ? `${TYPE_LABELS[type]} ${FEMININE_TYPES.has(type) ? 'selecionada' : 'selecionado'}`
          : `${TYPE_LABELS[type]}: novo item`}
      </h4>

      {type === 'text' && (
        <>
          <div className="field">
            <label>Fonte</label>
            <select
              className="input"
              value={values.fontFamily}
              onChange={(e) => {
                const fontFamily = e.target.value;
                onChange(hasItalic(fontFamily) ? { fontFamily } : { fontFamily, italic: false });
              }}
            >
              {FONT_GROUPS.map((group) => (
                <optgroup key={group} label={group}>
                  {Object.entries(FONT_FAMILIES)
                    .filter(([, f]) => f.group === group)
                    .map(([k, f]) => (
                      <option key={k} value={k} style={{ fontFamily: f.css }}>
                        {f.label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <div className="font-sample" style={{ font: cssFont({ ...values, fontSize: 22 }) }}>
              Ação, Conceição
            </div>
          </div>
          <div className="field">
            <label>Tamanho</label>
            <div className="row">
              <input
                className="input"
                type="number"
                min={4}
                max={200}
                value={values.fontSize}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (v >= 4 && v <= 200) onChange({ fontSize: v });
                }}
              />
              <button className={`icon-btn toggle${values.bold ? ' active' : ''}`} onClick={() => onChange({ bold: !values.bold })} title="Negrito" aria-label="Negrito">
                <Bold size={16} />
              </button>
              <button
                className={`icon-btn toggle${values.italic ? ' active' : ''}`}
                onClick={() => onChange({ italic: !values.italic })}
                disabled={!hasItalic(values.fontFamily)}
                title={hasItalic(values.fontFamily) ? 'Itálico' : 'Esta fonte não tem itálico'}
                aria-label="Itálico"
              >
                <Italic size={16} />
              </button>
            </div>
          </div>
          <ColorField label="Cor" value={values.color} onChange={set('color')} />
          <p className="muted small">
            {FONT_FAMILIES[values.fontFamily]?.pdf
              ? 'Fontes padrão do PDF deixam o arquivo menor. Acentos do português funcionam; emojis e outros alfabetos viram “?”.'
              : 'Esta fonte é incorporada ao PDF (só as letras usadas), então aparece igual em qualquer computador. Acentos do português funcionam; emojis e outros alfabetos viram “?”.'}
          </p>
        </>
      )}

      {(type === 'draw' || type === 'line') && (
        <>
          <ColorField label="Cor" value={values.color} onChange={set('color')} />
          <RangeField label="Espessura" value={values.strokeWidth} min={1} max={30} onChange={set('strokeWidth')} format={(v) => `${v} pt`} />
          <RangeField label="Opacidade" value={values.opacity} min={0.1} max={1} step={0.05} onChange={set('opacity')} format={pct} />
        </>
      )}

      {type === 'highlight' && (
        <>
          <ColorField label="Cor" value={values.color} onChange={set('color')} palette={SWATCHES.highlight} />
          <RangeField label="Opacidade" value={values.opacity} min={0.1} max={1} step={0.05} onChange={set('opacity')} format={pct} />
        </>
      )}

      {(type === 'rect' || type === 'ellipse') && (
        <>
          <ColorField label="Cor da borda" value={values.color} onChange={set('color')} />
          <RangeField label="Espessura da borda" value={values.strokeWidth} min={0} max={20} onChange={set('strokeWidth')} format={(v) => `${v} pt`} />
          <div className="field">
            <label className="check">
              <input type="checkbox" checked={Boolean(values.fill)} onChange={(e) => onChange({ fill: e.target.checked ? '#ffe3e3' : '' })} />
              Preencher
            </label>
          </div>
          {values.fill && <ColorField label="Cor de preenchimento" value={values.fill} onChange={set('fill')} />}
          <RangeField label="Opacidade" value={values.opacity} min={0.1} max={1} step={0.05} onChange={set('opacity')} format={pct} />
        </>
      )}

      {type === 'whiteout' && (
        <>
          <ColorField label="Cor" value={values.color} onChange={set('color')} />
          <p className="muted small">
            Use para cobrir textos ou imagens. Atenção: o conteúdo original continua no arquivo por baixo da cobertura;
            não serve para apagar dados sigilosos de forma definitiva.
          </p>
        </>
      )}

      {(type === 'image' || type === 'signature') && (
        <>
          <RangeField label="Opacidade" value={values.opacity} min={0.1} max={1} step={0.05} onChange={set('opacity')} format={pct} />
          {!selected && <p className="muted small">O item é inserido no centro da página visível. Depois, arraste para posicionar.</p>}
        </>
      )}

      {selected && (
        <div className="row props-actions">
          <button className="btn ghost small" onClick={onDuplicate}>
            <Copy size={15} /> Duplicar
          </button>
          <button className="btn danger small" onClick={onDelete}>
            <Trash size={15} /> Excluir
          </button>
        </div>
      )}
    </aside>
  );
}

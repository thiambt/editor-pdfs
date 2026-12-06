import { StandardFonts } from '@cantoo/pdf-lib';
import { CUSTOM_FONTS } from './fontFiles.js';

const STANDARD_FONTS = {
  Helvetica: {
    label: 'Helvetica',
    group: 'Padrão do PDF',
    css: 'Helvetica, Arial, sans-serif',
    baseline: 0.947,
    pdf: {
      regular: StandardFonts.Helvetica,
      bold: StandardFonts.HelveticaBold,
      italic: StandardFonts.HelveticaOblique,
      boldItalic: StandardFonts.HelveticaBoldOblique,
    },
  },
  Times: {
    label: 'Times',
    group: 'Padrão do PDF',
    css: '"Times New Roman", Times, serif',
    baseline: 0.938,
    pdf: {
      regular: StandardFonts.TimesRoman,
      bold: StandardFonts.TimesRomanBold,
      italic: StandardFonts.TimesRomanItalic,
      boldItalic: StandardFonts.TimesRomanBoldItalic,
    },
  },
  Courier: {
    label: 'Courier',
    group: 'Padrão do PDF',
    css: '"Courier New", Courier, monospace',
    baseline: 0.866,
    pdf: {
      regular: StandardFonts.Courier,
      bold: StandardFonts.CourierBold,
      italic: StandardFonts.CourierOblique,
      boldItalic: StandardFonts.CourierBoldOblique,
    },
  },
};

/** Todas as fontes do editor: padrão do PDF primeiro, depois as incorporadas. */
export const FONT_FAMILIES = { ...STANDARD_FONTS, ...CUSTOM_FONTS };

export const FONT_GROUPS = ['Padrão do PDF', 'Sem serifa', 'Com serifa', 'Manuscrita', 'Monoespaçada'];

export const LINE_HEIGHT = 1.2;

export function familyOf(ann) {
  return FONT_FAMILIES[ann.fontFamily] || FONT_FAMILIES.Helvetica;
}

export function hasItalic(familyKey) {
  const fam = FONT_FAMILIES[familyKey];
  return Boolean(fam && (fam.pdf || fam.files.italic));
}

/** Variante (regular, bold, italic, boldItalic), ignorando itálico onde a fonte não tem. */
export function variantOf(ann) {
  const italic = ann.italic && hasItalic(ann.fontFamily);
  return ann.bold && italic ? 'boldItalic' : ann.bold ? 'bold' : italic ? 'italic' : 'regular';
}

/** Descrição da fonte para CSS e para o canvas: "italic 700 100px Roboto". */
export function cssFont(ann, size = ann.fontSize) {
  const italic = ann.italic && hasItalic(ann.fontFamily);
  return `${italic ? 'italic ' : ''}${ann.bold ? 700 : 400} ${size}px ${familyOf(ann).css}`;
}

const baselineCache = new Map();

/**
 * Mede no navegador a posição da linha de base (fração do tamanho da fonte)
 * dentro de uma linha com line-height 1.2, exatamente como o editor desenha.
 */
export async function measureBaseline(ann) {
  const spec = cssFont(ann, 100);
  if (baselineCache.has(spec)) return baselineCache.get(spec);
  try {
    await document.fonts.load(spec, 'Ação');
  } catch {
    /* usa a fonte de reserva */
  }
  const box = document.createElement('div');
  box.style.cssText = `position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;font:${spec};line-height:${LINE_HEIGHT}`;
  const marker = document.createElement('span');
  marker.style.cssText = 'display:inline-block;width:1px;height:0;vertical-align:baseline';
  box.append('Ação', marker);
  document.body.appendChild(box);
  const ratio = (marker.getBoundingClientRect().bottom - box.getBoundingClientRect().top) / 100;
  box.remove();
  const value = ratio > 0.3 && ratio < 1.3 ? ratio : familyOf(ann).baseline || 0.94;
  baselineCache.set(spec, value);
  return value;
}

export const DEFAULT_STYLES = {
  text: { fontFamily: 'Helvetica', fontSize: 16, bold: false, italic: false, color: '#000000' },
  draw: { color: '#1c7ed6', strokeWidth: 3, opacity: 1 },
  highlight: { color: '#ffe066', opacity: 0.5 },
  rect: { color: '#e03131', strokeWidth: 2, fill: '', opacity: 1 },
  ellipse: { color: '#e03131', strokeWidth: 2, fill: '', opacity: 1 },
  line: { color: '#e03131', strokeWidth: 2, opacity: 1 },
  whiteout: { color: '#ffffff' },
  image: { opacity: 1 },
  signature: { opacity: 1 },
};

export const BOX_TYPES = new Set(['rect', 'ellipse', 'highlight', 'whiteout', 'image', 'signature']);

export const FEMININE_TYPES = new Set(['ellipse', 'line', 'image', 'signature']);

export const TYPE_LABELS = {
  text: 'Texto',
  draw: 'Desenho livre',
  highlight: 'Marca-texto',
  rect: 'Retângulo',
  ellipse: 'Elipse',
  line: 'Linha',
  whiteout: 'Corretivo',
  image: 'Imagem',
  signature: 'Assinatura',
};

import { StandardFonts } from '@cantoo/pdf-lib';

export const FONT_FAMILIES = {
  Helvetica: {
    label: 'Helvetica (sem serifa)',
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
    label: 'Times (com serifa)',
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
    label: 'Courier (monoespaçada)',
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

export const LINE_HEIGHT = 1.2;

export function pdfFontName(ann) {
  const fam = FONT_FAMILIES[ann.fontFamily] || FONT_FAMILIES.Helvetica;
  const key = ann.bold && ann.italic ? 'boldItalic' : ann.bold ? 'bold' : ann.italic ? 'italic' : 'regular';
  return fam.pdf[key];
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

import { degrees, BlendMode, LineCapStyle } from '@cantoo/pdf-lib';
import { loadPdfLib, savePdf } from '../../lib/pdfdoc.js';
import { hexToRgb } from '../../lib/color.js';
import { FONT_FAMILIES, LINE_HEIGHT, pdfFontName } from './styles.js';

/**
 * Grava as anotações do editor no PDF original.
 * viewports[i] é o PageViewport do pdf.js (escala 1, rotação da página):
 * as anotações estão nessas coordenadas de tela, com o eixo y para baixo.
 */
export async function exportAnnotatedPdf({ bytes, password, annotations, viewports }) {
  const doc = await loadPdfLib(bytes, password);
  const pages = doc.getPages();
  const fonts = new Map();
  const images = new Map();

  const getFont = async (name) => {
    if (!fonts.has(name)) fonts.set(name, await doc.embedFont(name));
    return fonts.get(name);
  };
  const getImage = async (ann) => {
    const key = ann.src;
    if (!images.has(key)) {
      images.set(key, ann.imgType === 'jpg' ? await doc.embedJpg(ann.bytes) : await doc.embedPng(ann.bytes));
    }
    return images.get(key);
  };

  for (const ann of annotations) {
    const page = pages[ann.page];
    const vp = viewports[ann.page];
    if (!page || !vp) continue;
    const rot = degrees(vp.rotation || 0);
    const pt = (x, y) => {
      const [px, py] = vp.convertToPdfPoint(x, y);
      return { x: px, y: py };
    };

    switch (ann.type) {
      case 'text': {
        const font = await getFont(pdfFontName(ann));
        const charset = new Set(font.getCharacterSet());
        const fam = FONT_FAMILIES[ann.fontFamily] || FONT_FAMILIES.Helvetica;
        const lines = (ann.text || '').split('\n');
        lines.forEach((raw, i) => {
          const line = Array.from(raw)
            .map((ch) => (charset.has(ch.codePointAt(0)) ? ch : '?'))
            .join('');
          if (!line.trim()) return;
          // fam.baseline já inclui o meio-entrelinha de line-height 1.2 no CSS.
          const base = pt(ann.x, ann.y + (i * LINE_HEIGHT + fam.baseline) * ann.fontSize);
          page.drawText(line, { ...base, size: ann.fontSize, font, color: hexToRgb(ann.color), rotate: rot });
        });
        break;
      }
      case 'rect':
      case 'highlight':
      case 'whiteout': {
        const bw = ann.type === 'rect' ? ann.strokeWidth : 0;
        const anchor = pt(ann.x + bw / 2, ann.y + ann.h - bw / 2);
        const opts = { ...anchor, width: Math.max(0, ann.w - bw), height: Math.max(0, ann.h - bw), rotate: rot };
        if (ann.type === 'rect') {
          if (bw > 0) {
            opts.borderColor = hexToRgb(ann.color);
            opts.borderWidth = bw;
            opts.borderOpacity = ann.opacity;
          }
          if (ann.fill) {
            opts.color = hexToRgb(ann.fill);
            opts.opacity = ann.opacity;
          }
        } else if (ann.type === 'highlight') {
          opts.color = hexToRgb(ann.color);
          opts.opacity = ann.opacity;
          opts.blendMode = BlendMode.Multiply;
        } else {
          opts.color = hexToRgb(ann.color);
        }
        page.drawRectangle(opts);
        break;
      }
      case 'ellipse': {
        const bw = ann.strokeWidth;
        const c = pt(ann.x + ann.w / 2, ann.y + ann.h / 2);
        const opts = { ...c, xScale: Math.max(0, (ann.w - bw) / 2), yScale: Math.max(0, (ann.h - bw) / 2), rotate: rot };
        if (bw > 0) {
          opts.borderColor = hexToRgb(ann.color);
          opts.borderWidth = bw;
          opts.borderOpacity = ann.opacity;
        }
        if (ann.fill) {
          opts.color = hexToRgb(ann.fill);
          opts.opacity = ann.opacity;
        }
        page.drawEllipse(opts);
        break;
      }
      case 'line': {
        page.drawLine({
          start: pt(ann.x1, ann.y1),
          end: pt(ann.x2, ann.y2),
          thickness: ann.strokeWidth,
          color: hexToRgb(ann.color),
          opacity: ann.opacity,
          lineCap: LineCapStyle.Round,
        });
        break;
      }
      case 'draw': {
        if (!ann.points || ann.points.length < 2) break;
        // drawSvgPath inverte o eixo y a partir de (x, y); por isso usamos -y.
        const d = ann.points
          .map(([x, y], i) => {
            const p = pt(x, y);
            return `${i ? 'L' : 'M'}${p.x.toFixed(2)},${(-p.y).toFixed(2)}`;
          })
          .join(' ');
        page.drawSvgPath(d, {
          x: 0,
          y: 0,
          borderColor: hexToRgb(ann.color),
          borderWidth: ann.strokeWidth,
          borderOpacity: ann.opacity,
          borderLineCap: LineCapStyle.Round,
        });
        break;
      }
      case 'image':
      case 'signature': {
        const img = await getImage(ann);
        page.drawImage(img, { ...pt(ann.x, ann.y + ann.h), width: ann.w, height: ann.h, rotate: rot, opacity: ann.opacity });
        break;
      }
      default:
        break;
    }
  }

  return savePdf(doc);
}

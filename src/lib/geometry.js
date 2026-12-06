import { degrees } from '@cantoo/pdf-lib';

/**
 * Descreve a página como ela aparece na tela (considerando /Rotate) e
 * converte pontos da tela (u para a direita, v para cima, a partir do canto
 * inferior esquerdo visível) em coordenadas do PDF.
 */
export function displayFrame(page) {
  const box = page.getCropBox();
  const r = ((page.getRotation().angle % 360) + 360) % 360;
  const { x: bx, y: by, width: W, height: H } = box;
  const swap = r === 90 || r === 270;
  const toPdf = (u, v) => {
    switch (r) {
      case 90:
        return { x: bx + W - v, y: by + u };
      case 180:
        return { x: bx + W - u, y: by + H - v };
      case 270:
        return { x: bx + v, y: by + H - u };
      default:
        return { x: bx + u, y: by + v };
    }
  };
  return { width: swap ? H : W, height: swap ? W : H, rotation: r, toPdf };
}

/**
 * Desenha um texto centralizado no ponto (u, v) da tela, girado em "angle"
 * graus (anti-horário) em relação à tela.
 */
export function drawCenteredText(page, frame, text, { u, v, font, size, angle = 0, ...opts }) {
  const width = font.widthOfTextAtSize(text, size);
  const cap = font.heightAtSize(size, { descender: false }) * 0.7;
  const a = (angle * Math.PI) / 180;
  // Origem do texto na tela para que o centro do texto caia em (u, v).
  const ou = u - (width / 2) * Math.cos(a) + (cap / 2) * Math.sin(a);
  const ov = v - (width / 2) * Math.sin(a) - (cap / 2) * Math.cos(a);
  const p = frame.toPdf(ou, ov);
  page.drawText(text, { x: p.x, y: p.y, size, font, rotate: degrees(angle + frame.rotation), ...opts });
  return width;
}

/**
 * Interpreta intervalos de páginas como "1-3, 5, 8-10" (base 1).
 * Devolve uma lista de grupos: [[0,1,2],[4],[7,8,9]] (base 0).
 * Lança um erro com mensagem em português se o texto for inválido.
 */
export function parseRangeGroups(text, totalPages) {
  const parts = String(text || '')
    .split(/[,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) throw new Error('Informe ao menos uma página ou intervalo.');
  return parts.map((part) => {
    const m = part.match(/^(\d+)?\s*-\s*(\d+)?$/);
    let start;
    let end;
    if (m) {
      start = m[1] ? parseInt(m[1], 10) : 1;
      end = m[2] ? parseInt(m[2], 10) : totalPages;
    } else if (/^\d+$/.test(part)) {
      start = end = parseInt(part, 10);
    } else {
      throw new Error(`Intervalo inválido: "${part}". Use o formato 1-3, 5, 8-10.`);
    }
    if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
      throw new Error(`"${part}" está fora do documento (1 a ${totalPages}).`);
    }
    const group = [];
    const step = start <= end ? 1 : -1;
    for (let p = start; step > 0 ? p <= end : p >= end; p += step) group.push(p - 1);
    return group;
  });
}

/** Igual a parseRangeGroups, mas achata e remove duplicatas, mantendo a ordem. */
export function parsePageSet(text, totalPages) {
  if (!String(text || '').trim()) return [...Array(totalPages).keys()];
  const seen = new Set();
  const out = [];
  for (const g of parseRangeGroups(text, totalPages)) {
    for (const i of g) {
      if (!seen.has(i)) {
        seen.add(i);
        out.push(i);
      }
    }
  }
  return out;
}

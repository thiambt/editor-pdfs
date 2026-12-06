import { useCallback, useEffect, useRef, useState } from 'react';
import { openPdfJs, isPasswordError, closePdfJs } from './pdfjs.js';
import { readFileBytes, uid } from './files.js';

const COLORS = ['#e03131', '#1c7ed6', '#2f9e44', '#f08c00', '#7048e8', '#0c8599', '#d6336c', '#5c940d'];

/**
 * Carrega vários PDFs, pedindo senha um a um quando necessário.
 * Cada fonte: { id, name, size, bytes, password, doc, numPages, color }
 */
export function useMultiPdf() {
  const [sources, setSources] = useState([]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState([]);
  const [prompt, setPrompt] = useState(null); // { file, wrong, resolve }
  const colorIdx = useRef(0);
  const docs = useRef([]);

  useEffect(() => () => docs.current.forEach(closePdfJs), []);

  const askPassword = (file, wrong) => new Promise((resolve) => setPrompt({ file, wrong, resolve }));

  const addFiles = useCallback(async (files) => {
    setBusy(true);
    const added = [];
    const errs = [];
    for (const file of files) {
      if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) {
        errs.push(`"${file.name}" não é um PDF.`);
        continue;
      }
      const bytes = await readFileBytes(file);
      let password;
      let wrong = false;
      for (;;) {
        try {
          const doc = await openPdfJs(bytes, password);
          docs.current.push(doc);
          added.push({
            id: uid('src'),
            name: file.name,
            size: file.size,
            bytes,
            password: password || '',
            doc,
            numPages: doc.numPages,
            color: COLORS[colorIdx.current++ % COLORS.length],
          });
          break;
        } catch (err) {
          if (isPasswordError(err)) {
            password = await askPassword(file, wrong);
            setPrompt(null);
            wrong = true;
            if (password === null) {
              errs.push(`"${file.name}" foi ignorado (sem senha).`);
              break;
            }
          } else {
            errs.push(`Não foi possível abrir "${file.name}".`);
            break;
          }
        }
      }
    }
    setErrors(errs);
    setSources((s) => [...s, ...added]);
    setBusy(false);
    return added;
  }, []);

  const removeSource = useCallback((id) => setSources((s) => s.filter((x) => x.id !== id)), []);
  const clear = useCallback(() => setSources([]), []);

  return { sources, setSources, addFiles, removeSource, clear, busy, errors, prompt };
}

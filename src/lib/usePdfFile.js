import { useCallback, useRef, useState } from 'react';
import { openPdfJs, isPasswordError, closePdfJs } from './pdfjs.js';
import { readFileBytes } from './files.js';

/**
 * Carrega um PDF escolhido pelo usuário e cuida do pedido de senha.
 * Devolve { pdf: {file, name, bytes, password, doc, numPages} | null, ... }.
 */
export function usePdfFile() {
  const [pdf, setPdf] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needPassword, setNeedPassword] = useState(null); // { file, bytes, wrong }
  const lastDoc = useRef(null);

  const finish = useCallback(async (file, bytes, password) => {
    setLoading(true);
    setError('');
    try {
      const doc = await openPdfJs(bytes, password);
      closePdfJs(lastDoc.current);
      lastDoc.current = doc;
      setNeedPassword(null);
      setPdf({ file, name: file.name, bytes, password: password || '', doc, numPages: doc.numPages });
    } catch (err) {
      if (isPasswordError(err)) {
        setNeedPassword({ file, bytes, wrong: Boolean(password) });
      } else {
        setError(`Não foi possível abrir "${file.name}". O arquivo pode estar corrompido ou não ser um PDF.`);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const openFile = useCallback(
    async (file) => {
      if (!file) return;
      const bytes = await readFileBytes(file);
      await finish(file, bytes);
    },
    [finish],
  );

  const submitPassword = useCallback(
    (password) => needPassword && finish(needPassword.file, needPassword.bytes, password),
    [needPassword, finish],
  );

  const reset = useCallback(() => {
    closePdfJs(lastDoc.current);
    lastDoc.current = null;
    setPdf(null);
    setError('');
    setNeedPassword(null);
  }, []);

  return { pdf, loading, error, setError, needPassword, openFile, submitPassword, cancelPassword: () => setNeedPassword(null), reset };
}

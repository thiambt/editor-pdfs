import { useEffect, useState } from 'react';

/** Executa "build" (assíncrono) pouco depois das dependências mudarem. */
export function useDebouncedPreview(build, deps, delay = 350) {
  const [bytes, setBytes] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const out = await build();
        if (!cancelled && out) {
          setBytes(out);
          setError('');
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { bytes, error };
}

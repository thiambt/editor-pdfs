import { useCallback, useRef, useState } from 'react';

const LIMIT = 100;

/**
 * Estado com desfazer/refazer.
 * - apply(fn): grava no histórico e altera.
 * - preview(fn): altera sem gravar (durante arrastos).
 * - checkpoint(before): grava "before" no histórico ao fim de um arrasto.
 */
export function useHistory(initial) {
  const [state, setState] = useState({ past: [], present: initial, future: [] });
  const ref = useRef(state);
  ref.current = state;

  const apply = useCallback((fn) => {
    setState((s) => {
      const next = fn(s.present);
      if (next === s.present) return s;
      return { past: [...s.past, s.present].slice(-LIMIT), present: next, future: [] };
    });
  }, []);

  const preview = useCallback((fn) => {
    setState((s) => ({ ...s, present: fn(s.present) }));
  }, []);

  const checkpoint = useCallback((before) => {
    setState((s) => (before === s.present ? s : { past: [...s.past, before].slice(-LIMIT), present: s.present, future: [] }));
  }, []);

  const undo = useCallback(() => {
    setState((s) => {
      if (!s.past.length) return s;
      return { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] };
    });
  }, []);

  const redo = useCallback(() => {
    setState((s) => {
      if (!s.future.length) return s;
      return { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) };
    });
  }, []);

  const reset = useCallback((value) => setState({ past: [], present: value, future: [] }), []);

  return {
    value: state.present,
    getValue: () => ref.current.present,
    apply,
    preview,
    checkpoint,
    undo,
    redo,
    reset,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}

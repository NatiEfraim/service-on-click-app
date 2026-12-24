'use client';

import { useEffect, useRef } from 'react';

/** close gets the event: a press outside `refs`, or Escape. */
export function useOutsideClose(open, close, refs) {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (refs.some((ref) => ref.current?.contains(event.target))) return;
      latest.current(event);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') latest.current(event);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

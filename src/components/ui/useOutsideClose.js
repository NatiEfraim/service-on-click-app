'use client';

import { useEffect, useRef } from 'react';

export function useOutsideClose(open, close, refs) {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (refs.some((ref) => ref.current?.contains(event.target))) return;
      latest.current();
    };
    const onKey = (event) => {
      if (event.key === 'Escape') latest.current();
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the refs are stable objects
  }, [open]);
}

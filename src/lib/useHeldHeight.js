'use client';

import { useCallback } from 'react';

export function useHeldHeight() {
  return useCallback((el) => {
    if (!el) return;
    let tallest = 0;
    const hold = () => {
      const natural = el.scrollHeight;
      if (natural > tallest) {
        tallest = natural;
        el.style.minHeight = `${tallest}px`;
      }
    };
    hold();
    const observer = new ResizeObserver(hold);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
}

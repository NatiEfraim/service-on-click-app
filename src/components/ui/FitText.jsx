'use client';

import { useLayoutEffect, useRef } from 'react';

export function FitText({ children, lines = 2, max = 12.5, min = 9.5 }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => {
      let size = max;
      el.style.fontSize = `${size}px`;
      const tooTall = () => el.scrollHeight > parseFloat(getComputedStyle(el).lineHeight) * lines + 1;
      while (tooTall() && size > min) {
        size -= 0.5;
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    let alive = true;
    document.fonts?.ready.then(() => alive && fit());
    return () => {
      alive = false;
    };
  }, [children, lines, max, min]);

  return (
    <span ref={ref} className="fit-text">
      {children}
    </span>
  );
}

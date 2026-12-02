'use client';

import { useLayoutEffect } from 'react';

export function useFitToWindow(ref, minHeight = 240, enabled = true, { fill = false } = {}) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return undefined;
    const page = el.closest('.page');
    const fit = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const footer = document.querySelector('.app-footer')?.offsetHeight ?? 0;
      const below = (page ? parseFloat(getComputedStyle(page).paddingBottom) : 0) + footer;
      const next = `${Math.max(minHeight, window.innerHeight - top - below)}px`;
      if (el.style.maxHeight !== next) el.style.maxHeight = next;
      if (fill && el.style.height !== next) el.style.height = next;
    };
    fit();
    let frame = 0;
    const refit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    window.addEventListener('resize', refit);
    const observer = new ResizeObserver(refit);
    observer.observe(page ?? document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', refit);
      observer.disconnect();
      if (fill) el.style.height = '';
    };
  }, [ref, minHeight, enabled, fill]);
}

'use client';

import { useLayoutEffect } from 'react';

export function useWindowMeasure(active, measure, deps, { followMs = 0, observe = null } = {}) {
  useLayoutEffect(() => {
    if (!active) return undefined;
    measure();
    let frame = 0;
    if (followMs > 0) {
      const started = performance.now();
      const follow = () => {
        measure();
        if (performance.now() - started < followMs) frame = requestAnimationFrame(follow);
      };
      frame = requestAnimationFrame(follow);
    }
    const observer = observe ? new ResizeObserver(measure) : null;
    if (observer && observe.current) observer.observe(observe.current);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller says when to start over
  }, [active, followMs, ...deps]);
}

'use client';

import { useLayoutEffect, useRef } from 'react';
import { CONTENT_FADE_MS, EASE_OUT, prefersReducedMotion } from '@/lib/motion';

// rise={false}: opacity only, no transform (keeps sticky / fixed children working while it plays).
export function FadeIn({ children, as: Tag = 'div', duration = CONTENT_FADE_MS, rise = true, ...rest }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const frames = !rise || prefersReducedMotion() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }];
    const fade = el.animate(frames, { duration, easing: EASE_OUT });
    return () => fade.cancel();
  }, [duration, rise]);

  return (
    <Tag ref={ref} {...rest}>
      {children}
    </Tag>
  );
}

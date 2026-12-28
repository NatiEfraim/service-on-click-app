'use client';

import { useLayoutEffect, useRef } from 'react';
import { EASE_OUT, prefersReducedMotion, RESIZE_MS } from '@/lib/motion';

const HEIGHT_TRANSITIONS = new Set(['grid-template-rows', 'height', 'max-height']);

function growsSmoothly(content) {
  return content.getAnimations({ subtree: true }).some((animation) => HEIGHT_TRANSITIONS.has(animation.transitionProperty));
}

export function SmoothSize({ children, as: Tag = 'div', easing = EASE_OUT, duration = RESIZE_MS, paused = false, ...rest }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const check = useRef(null);
  const glide = useRef({ easing, duration, paused });
  useLayoutEffect(() => {
    glide.current = { easing, duration, paused };
    check.current?.();
  });

  useLayoutEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let last = content.offsetHeight;
    let running = null;

    const onResize = () => {
      const next = content.offsetHeight;
      if (next === last) return;
      const from = running ? box.getBoundingClientRect().height : last;
      last = next;
      running?.cancel();
      running = null;
      if (growsSmoothly(content)) return;
      if (reduce.matches || glide.current.paused || Math.abs(from - next) < 1) return;
      running = box.animate([{ height: `${from}px`, overflow: 'clip' }, { height: `${next}px`, overflow: 'clip' }], { duration: glide.current.duration, easing: glide.current.easing });
      running.onfinish = () => (running = null);
    };
    check.current = onResize;
    const observer = new ResizeObserver(onResize);
    observer.observe(content);
    return () => {
      check.current = null;
      observer.disconnect();
      running?.cancel();
    };
  }, []);

  return (
    <Tag ref={outer} {...rest}>
      <div ref={inner} style={{ display: 'flow-root' }}>
        {children}
      </div>
    </Tag>
  );
}

export function useSmoothHeight(ref, key) {
  const last = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const next = el.getBoundingClientRect().height;
    const from = last.current;
    last.current = next;
    if (from === null || Math.abs(from - next) < 1 || prefersReducedMotion()) return;
    const glide = el.animate([{ height: `${from}px`, overflow: 'clip' }, { height: `${next}px`, overflow: 'clip' }], { duration: RESIZE_MS, easing: EASE_OUT });
    return () => glide.cancel();
  }, [ref, key]);
}

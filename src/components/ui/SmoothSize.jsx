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

// the height the element takes on its own, with any "except" children (e.g. chips that are leaving) left out
export function naturalHeight(el, except) {
  const hidden = except ? [...el.querySelectorAll(except)] : [];
  const display = hidden.map((node) => node.style.display);
  for (const node of hidden) node.style.display = "none";
  const height = el.getBoundingClientRect().height;
  hidden.forEach((node, index) => (node.style.display = display[index]));
  return height;
}

// what a key change does: a change to null while a glide runs keeps it running (its onfinish records the end height);
// a change to null otherwise only records; any other change glides, from the height on screen if one is running
export function heightStep(key, gliding) {
  if (key == null) return gliding ? "keep" : "record";
  return "glide";
}

/*
 * Glides an element from the height it had to the height it has now, each time key changes (measured in the commit,
 * before paint: one owner, one animation, no ResizeObserver chain). A change of key while a glide runs continues from
 * the height on screen. key null/undefined: only record the height (no glide).
 * track: keep the recorded height current through ResizeObserver between keys, so a change that should not glide
 *   (another refetch, a window resize) never becomes the "from" of the next glide.
 * except: a selector of children left out of the target height (they are on their way out and clip while it glides).
 * Reduced motion: no glide.
 */
export function useSmoothHeight(ref, key, { track = false, except } = {}) {
  const last = useRef(null);
  const running = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const playing = running.current;
    const step = heightStep(key, Boolean(playing));
    if (step === "keep") return;
    const from = playing ? el.getBoundingClientRect().height : last.current;
    playing?.cancel();
    running.current = null;
    const next = naturalHeight(el, except);
    last.current = next;
    if (step === "record" || from === null || Math.abs(from - next) < 1 || prefersReducedMotion()) return;
    const glide = el.animate([{ height: `${from}px`, overflow: "clip" }, { height: `${next}px`, overflow: "clip" }], { duration: RESIZE_MS, easing: EASE_OUT });
    running.current = glide;
    glide.onfinish = () => {
      if (running.current !== glide) return;
      running.current = null;
      last.current = el.getBoundingClientRect().height;
    };
  }, [ref, key, except]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!track || !el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => {
      if (!running.current) last.current = el.getBoundingClientRect().height;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, track]);

  useLayoutEffect(() => () => running.current?.cancel(), []);
}

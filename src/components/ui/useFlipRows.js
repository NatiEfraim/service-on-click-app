'use client';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { EASE_OUT, ROW_SORT_MS, prefersReducedMotion } from '@/lib/motion';
import { flipOffset } from './flip-rows';

const STALE_MS = 500;
const MARGIN = 80;

function viewBox(tbody) {
  const scroller = tbody.closest('.queue-scroll');
  const head = tbody.parentElement?.tHead;
  if (scroller) {
    const box = scroller.getBoundingClientRect();
    return { top: box.top + (head ? head.offsetHeight : 0), bottom: box.bottom };
  }
  return { top: 0, bottom: window.innerHeight };
}

export function useFlipRows(order) {
  const bodyRef = useRef(null);
  const before = useRef(null);
  const running = useRef([]);

  const capture = useCallback(() => {
    const tbody = bodyRef.current;
    if (!tbody || prefersReducedMotion()) return;
    const tops = new Map();
    for (const tr of tbody.rows) tops.set(tr, tr.getBoundingClientRect().top);
    const snap = { tops, at: performance.now() };
    before.current = snap;
    setTimeout(() => {
      if (before.current === snap) before.current = null;
    }, STALE_MS);
  }, []);

  useLayoutEffect(() => {
    const snap = before.current;
    const tbody = bodyRef.current;
    if (!snap || !tbody) return;
    before.current = null;
    if (performance.now() - snap.at > STALE_MS) return;

    for (const animation of running.current) animation.cancel();
    running.current = [];

    const view = viewBox(tbody);
    const moves = [];
    for (const tr of tbody.rows) {
      const oldTop = snap.tops.get(tr);
      if (oldTop === undefined) continue;
      const box = tr.getBoundingClientRect();
      const offset = flipOffset(oldTop, box.top, box.height, view, MARGIN);
      if (offset) moves.push([tr, offset]);
    }
    for (const [tr, offset] of moves) {
      if (typeof tr.animate !== 'function') continue;
      running.current.push(
        tr.animate([{ transform: `translateY(${offset}px)` }, { transform: 'translateY(0)' }], {
          duration: ROW_SORT_MS,
          easing: EASE_OUT,
        }),
      );
    }
  }, [order]);

  useEffect(
    () => () => {
      for (const animation of running.current) animation.cancel();
      running.current = [];
      before.current = null;
    },
    [],
  );

  return { bodyRef, capture };
}

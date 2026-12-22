'use client';

import { useEffect, useRef, useState } from 'react';
import { usePresence } from '@/components/ui/usePresence';

export const SPIN_DELAY_MS = 150;
export const SPIN_MIN_MS = 400;
export const SPIN_FADE_MS = 150;
export const REVEAL_MS = 220;
export const REVEAL_STEP_MS = 25;
export const REVEAL_SPREAD_MS = 150;

export function liveWindowMs(glideMs, margin = 120) {
  return SPIN_MIN_MS + SPIN_FADE_MS + Math.max(glideMs, REVEAL_MS + REVEAL_SPREAD_MS) + margin;
}

export function holdLeft(shownAt, now) {
  return Math.max(0, SPIN_MIN_MS - (now - shownAt));
}

export function usePendingHold(pending) {
  const [shown, setShown] = useState(false);
  const since = useRef(0);

  useEffect(() => {
    if (pending && !shown) {
      const timer = setTimeout(() => {
        since.current = performance.now();
        setShown(true);
      }, SPIN_DELAY_MS);
      return () => clearTimeout(timer);
    }
    if (!pending && shown) {
      const timer = setTimeout(() => setShown(false), holdLeft(since.current, performance.now()));
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [pending, shown]);

  const presence = usePresence(shown, SPIN_FADE_MS);
  return { spinner: presence.mounted, closing: presence.closing, busy: pending || presence.mounted };
}

'use client';

import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

export const SWAP_OUT_MS = 140;

// Keyed content swap: when the value's key changes, keep showing the old value with `out` true for `ms`
// (so it can fade out), then show the new one. Updates that keep the key pass straight through.
// Rapid changes restart the wait, so only the last pick fades in.
export function useSwapOut(value, keyOf, ms = SWAP_OUT_MS) {
  const key = keyOf(value);
  const [shownKey, setShownKey] = useState(key);
  const [last, setLast] = useState(value);
  const swapping = key !== shownKey;
  if (!swapping && last !== value) setLast(value);

  useEffect(() => {
    if (!swapping) return undefined;
    const timer = window.setTimeout(() => setShownKey(key), prefersReducedMotion() ? 0 : ms);
    return () => window.clearTimeout(timer);
  }, [key, swapping, ms]);

  return { shown: swapping ? last : value, shownKey, out: swapping };
}

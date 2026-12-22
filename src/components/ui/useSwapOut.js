'use client';

import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

export const SWAP_OUT_MS = 140;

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

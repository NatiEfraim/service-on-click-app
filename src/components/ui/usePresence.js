'use client';

import { useEffect, useState } from 'react';
import { MENU_EXIT_MS, prefersReducedMotion } from '@/lib/motion';

export function usePresence(open, exitMs = MENU_EXIT_MS) {
  const [mounted, setMounted] = useState(open);

  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open || !mounted) return;
    const timer = window.setTimeout(() => setMounted(false), prefersReducedMotion() ? 0 : exitMs);
    return () => window.clearTimeout(timer);
  }, [open, mounted, exitMs]);

  return { mounted, closing: mounted && !open };
}

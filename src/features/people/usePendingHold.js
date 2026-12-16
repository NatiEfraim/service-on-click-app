'use client';

import { useEffect, useRef, useState } from 'react';
import { usePresence } from '@/components/ui/usePresence';

// keep in step with the .ppl-roles-spin fade in people.css
export const SPIN_DELAY_MS = 150;
export const SPIN_MIN_MS = 400;
export const SPIN_FADE_MS = 150;
// the chips' fade-in after the wait (RoleChips): each 220ms, 25ms apart, the stagger capped at 150ms
export const REVEAL_MS = 220;
export const REVEAL_STEP_MS = 25;
export const REVEAL_SPREAD_MS = 150;

// how long a saved row must stay live after its new chips land, so the spinner hold, its fade-out, the row glide and
// the chips' fade-in all finish inside it (plus a margin): the glide and reveal are keyed on the live batch
export function liveWindowMs(glideMs, margin = 120) {
  return SPIN_MIN_MS + SPIN_FADE_MS + Math.max(glideMs, REVEAL_MS + REVEAL_SPREAD_MS) + margin;
}

// how much longer a spinner shown since shownAt must stay up
export function holdLeft(shownAt, now) {
  return Math.max(0, SPIN_MIN_MS - (now - shownAt));
}

// Flash guard around a pending flag: the spinner shows only once pending lasted SPIN_DELAY_MS, then stays at least
// SPIN_MIN_MS, then fades out. busy covers all of it (pending, the hold and the fade-out), so the caller can hold the
// reveal of the new content until the spinner is gone.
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

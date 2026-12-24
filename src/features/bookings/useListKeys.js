'use client';

import { useState } from 'react';
import { hasOpenOverlay } from '@/components/ui/overlay';
import { canUsePlainHotkey, listCommand, stepIndex } from '@/lib/hotkeys';
import { useHotkeys } from '@/lib/useHotkeys';
import { bookingKey, useBookingDrawer } from './useBookingDrawer';

export function useListKeys(rows, resetKey = '') {
  const drawer = useBookingDrawer();
  const [focus, setFocus] = useState({ key: null, index: -1, resetKey });
  const sameList = focus.resetKey === resetKey;
  const found = sameList && focus.key ? rows.findIndex((row) => bookingKey(row) === focus.key) : -1;
  const index = found >= 0 ? found : sameList && focus.index >= 0 && rows.length ? Math.min(focus.index, rows.length - 1) : -1;

  useHotkeys((event) => {
    const command = listCommand(event);
    if (!command || !rows.length || !canUsePlainHotkey(event, { overlayOpen: hasOpenOverlay() })) return false;
    if (event.target?.closest?.('[role="radiogroup"], [role="tablist"], [role="menu"], [role="slider"]')) return false;
    if (command === 'open') {
      if (index < 0 || event.target?.closest?.('button, a, label, [role="button"], [tabindex]:not(main)')) return false;
      drawer.open(bookingKey(rows[index]));
      setFocus({ key: bookingKey(rows[index]), index, resetKey, hidden: true });
      return true;
    }
    const next = stepIndex(index, command === 'next' ? 1 : -1, rows.length);
    setFocus({ key: bookingKey(rows[next]), index: next, resetKey });
    return true;
  }, rows.length > 0);

  return index >= 0 && !focus.hidden && !drawer.key ? bookingKey(rows[index]) : null;
}

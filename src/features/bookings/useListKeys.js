'use client';

import { useState } from 'react';
import { hasOpenOverlay } from '@/components/ui/overlay';
import { canUsePlainHotkey, listCommand, stepIndex } from '@/lib/hotkeys';
import { useHotkeys } from '@/lib/useHotkeys';
import { bookingKey, useBookingDrawer } from './useBookingDrawer';

/**
 * ↑/↓ (or J/K) move a focus mark over the request rows and Enter opens the focused one in the drawer.
 * Off while typing in a field and while any dialog, drawer or menu is open. Returns the focused row's key.
 */
export function useListKeys(rows, resetKey = '') {
  const drawer = useBookingDrawer();
  const [focus, setFocus] = useState({ key: null, index: -1, resetKey });
  // new filters, view or tab (resetKey): a different list, so no row is focused until the user moves again
  const sameList = focus.resetKey === resetKey;
  const found = sameList && focus.key ? rows.findIndex((row) => bookingKey(row) === focus.key) : -1;
  // the focused row left this same list (decided): the mark stays at the same place
  const index = found >= 0 ? found : sameList && focus.index >= 0 && rows.length ? Math.min(focus.index, rows.length - 1) : -1;

  useHotkeys((event) => {
    const command = listCommand(event);
    if (!command || !rows.length || !canUsePlainHotkey(event, { overlayOpen: hasOpenOverlay() })) return false;
    // controls that use the arrows themselves (segmented views, tabs, menus) keep them
    if (event.target?.closest?.('[role="radiogroup"], [role="tablist"], [role="menu"], [role="slider"]')) return false;
    if (command === 'open') {
      // Enter on a focused button or link keeps doing what that control does
      if (index < 0 || event.target?.closest?.('button, a, label, [role="button"], [tabindex]:not(main)')) return false;
      drawer.open(bookingKey(rows[index]));
      // the opened row is marked as open already: hide the keyboard mark, keep the place for the next arrow
      setFocus({ key: bookingKey(rows[index]), index, resetKey, hidden: true });
      return true;
    }
    const next = stepIndex(index, command === 'next' ? 1 : -1, rows.length);
    setFocus({ key: bookingKey(rows[next]), index: next, resetKey });
    return true;
  }, rows.length > 0);

  // while a request is open (by Enter or by a click) the open row is the only mark
  return index >= 0 && !focus.hidden && !drawer.key ? bookingKey(rows[index]) : null;
}

'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { TUTORIAL_ID_MARK, useTutorialMode } from '@/lib/tutorialMode';
import { useSetSearchParams } from '@/lib/useSetSearchParams';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const bookingKey = (booking) => (booking?.uuid ? String(booking.uuid) : booking?.serial_number != null ? String(booking.serial_number) : null);

export const isBookingKey = (booking, key) => Boolean(booking && key && (String(booking.uuid ?? '') === key || String(booking.serial_number ?? '') === key));

export function useBookingDrawer() {
  const search = useSearchParams();
  const setParams = useSetSearchParams();

  const raw = search.get('booking');
  const tutorial = useTutorialMode();
  // a tutorial's dummy booking left in the address (a tour cut short, the browser's history) never opens in real mode
  const stale = Boolean(raw) && !tutorial && raw.toLowerCase().startsWith(TUTORIAL_ID_MARK);
  const key = raw && !stale && (UUID.test(raw) || /^\d+$/.test(raw)) ? raw : null;

  const open = useCallback((next) => setParams({ booking: String(next) }, 'push'), [setParams]);
  const close = useCallback(() => setParams({ booking: null }), [setParams]);
  const go = useCallback((next) => setParams({ booking: String(next) }), [setParams]);

  return { key, open, close, go, matches: (booking) => isBookingKey(booking, key) };
}

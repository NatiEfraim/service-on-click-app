'use client';

import { useCallback } from 'react';
import { listKey, pushRecent, recentFromBooking, removeByKey } from '@/lib/localList';
import { isTutorialMode } from '@/lib/tutorialMode';
import { useLocalList } from '@/lib/useLocalList';
import { useSession } from '@/providers/SessionProvider';

export function useRecentBookings() {
  const { me } = useSession();
  const [items, update] = useLocalList(listKey('recent-bookings', me?.user?.uuid ?? me?.user?.personal_number));
  const record = useCallback((booking) => {
    if (isTutorialMode()) return; // dummy bookings are never remembered, and a real one is not forgotten for them
    const item = recentFromBooking(booking);
    if (item) update((list) => pushRecent(list, item));
  }, [update]);
  const forget = useCallback((key) => {
    if (!isTutorialMode()) update((list) => removeByKey(list.filter((entry) => entry.serial !== key), key));
  }, [update]);
  return { items, record, forget };
}

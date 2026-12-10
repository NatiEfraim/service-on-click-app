'use client';

import { useCallback } from 'react';
import { listKey, pushRecent, recentFromBooking, removeByKey } from '@/lib/localList';
import { useLocalList } from '@/lib/useLocalList';
import { useSession } from '@/providers/SessionProvider';

/** The last requests this user opened (newest first, at most five), kept in this browser. */
export function useRecentBookings() {
  const { me } = useSession();
  const [items, update] = useLocalList(listKey('recent-bookings', me?.user?.uuid ?? me?.user?.personal_number));
  const record = useCallback((booking) => {
    const item = recentFromBooking(booking);
    if (item) update((list) => pushRecent(list, item));
  }, [update]);
  // a request the user can no longer open (403/404) leaves the list
  const forget = useCallback((key) => update((list) => removeByKey(list.filter((entry) => entry.serial !== key), key)), [update]);
  return { items, record, forget };
}

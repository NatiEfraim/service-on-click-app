'use client';

import { useCallback } from 'react';
import { isHiddenType } from '@/lib/hiddenTypes';
import { listKey, pushRecent, recentFromBooking, removeByKey } from '@/lib/localList';
import { useLocalList } from '@/lib/useLocalList';
import { useSession } from '@/providers/SessionProvider';

export function useRecentBookings() {
  const { me } = useSession();
  const [items, update] = useLocalList(listKey('recent-bookings', me?.user?.uuid ?? me?.user?.personal_number));
  const record = useCallback((booking) => {
    const item = recentFromBooking(booking);
    if (item) update((list) => pushRecent(list, item));
  }, [update]);
  const forget = useCallback((key) => update((list) => removeByKey(list.filter((entry) => entry.serial !== key), key)), [update]);
  return { items: items.filter((item) => !isHiddenType(item.typeId)), record, forget };
}

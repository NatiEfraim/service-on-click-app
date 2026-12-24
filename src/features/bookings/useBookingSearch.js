'use client';

import { useQuery } from '@tanstack/react-query';
import { bookingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useUnitSelection } from '@/lib/useUnitSelection';

const BOOKING_SEARCH_MIN = 2;

export function useBookingSearch(query, { enabled = true, perPage = 6 } = {}) {
  const { scoped } = useUnitSelection();
  return useQuery(scoped({
    queryKey: [...keys.bookingSearch(query), perPage],
    queryFn: ({ signal, units }) => bookingsApi.list({ q: query, per_page: perPage, units }, signal),
    enabled: enabled && query.length >= BOOKING_SEARCH_MIN,
  }));
}

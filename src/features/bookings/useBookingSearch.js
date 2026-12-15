'use client';

import { useQuery } from '@tanstack/react-query';
import { bookingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

const BOOKING_SEARCH_MIN = 2;

/** Requests matching a serial number, personal number or name: the top bar's search and the command palette. */
export function useBookingSearch(query, { enabled = true, perPage = 6 } = {}) {
  return useQuery({
    queryKey: [...keys.bookingSearch(query), perPage],
    queryFn: ({ signal }) => bookingsApi.list({ q: query, per_page: perPage }, signal),
    enabled: enabled && query.length >= BOOKING_SEARCH_MIN,
  });
}

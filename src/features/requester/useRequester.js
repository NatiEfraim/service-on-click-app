'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchCatalog, fetchCounters, fetchMyRequests } from './requesterData';

export const REQUESTER_KEY = ['requester'];

export function useCatalog() {
  return useQuery({ queryKey: [...REQUESTER_KEY, 'catalog'], queryFn: ({ signal }) => fetchCatalog(signal), staleTime: 5 * 60_000 });
}

export function useCounters() {
  return useQuery({ queryKey: [...REQUESTER_KEY, 'counters'], queryFn: ({ signal }) => fetchCounters(signal) });
}

export function useMyRequests({ openOnly = false } = {}) {
  return useQuery({
    queryKey: [...REQUESTER_KEY, 'requests', openOnly ? 'open' : 'all'],
    queryFn: ({ signal }) => fetchMyRequests(signal, { openOnly }),
  });
}

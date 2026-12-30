'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { bookingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useSession } from '@/providers/SessionProvider';

const DASHBOARDS = ['domain-dashboard'];

export function rowLook(booking) {
  if (booking.is_seen) return 'opened';
  return booking.is_seen === false && booking.stage !== 'closed' ? 'new' : '';
}

export function withSeen(data, uuid) {
  const mark = (rows) => (rows.some((row) => row?.uuid === uuid && row.is_seen === false) ? rows.map((row) => (row?.uuid === uuid ? { ...row, is_seen: true } : row)) : rows);
  if (Array.isArray(data?.pages)) {
    const pages = data.pages.map((page) => withSeen(page, uuid));
    return pages.some((page, index) => page !== data.pages[index]) ? { ...data, pages } : data;
  }
  for (const key of ['data', 'oldest']) {
    if (!Array.isArray(data?.[key])) continue;
    const rows = mark(data[key]);
    return rows === data[key] ? data : { ...data, [key]: rows };
  }
  return data;
}

export function useMarkSeen(uuid) {
  const client = useQueryClient();
  const { me } = useSession();
  const watching = Boolean(me.view_as);
  useEffect(() => {
    if (!uuid || watching) return;
    bookingsApi
      .markSeen(uuid)
      .then(() => {
        for (const queryKey of [keys.bookings, DASHBOARDS]) client.setQueriesData({ queryKey }, (data) => withSeen(data, uuid));
      })
      .catch(() => {});
  }, [uuid, watching, client]);
}

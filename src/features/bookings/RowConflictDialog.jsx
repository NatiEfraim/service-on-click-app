'use client';

import { useQuery } from '@tanstack/react-query';
import { bookingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { ResolveConflictDialog } from './ResolveConflictDialog';

/**
 * The conflict dialog opened from a list row. A row carries no conflict id and no app status, so the booking's detail is
 * read first (the same cache entry the side panel uses); the dialog opens once it is in.
 */
export function RowConflictDialog({ row, onClose }) {
  const bookingKey = row.uuid ?? String(row.serial_number);
  const detail = useQuery({
    queryKey: keys.bookingDetail(bookingKey),
    queryFn: ({ signal }) => bookingsApi.get(bookingKey, signal),
    staleTime: 5_000,
  });

  if (!detail.data) return null;
  return <ResolveConflictDialog booking={detail.data} onClose={onClose} />;
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { bookingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { ResolveConflictDialog } from './ResolveConflictDialog';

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

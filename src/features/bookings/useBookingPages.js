'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { usePublishDrawerList } from './drawerList';
import { bookingKey } from './useBookingDrawer';

/**
 * A booking list that loads page after page as it scrolls (the queue, the requests list, the bookings report):
 * `fetchPage(page, signal)` returns one page ({ data, meta: { page, last_page, total } }). While new filters load the
 * old rows stay (placeholder data). The rows are published to the booking drawer, which steps through them in order
 * (‹ › and ↑ ↓) and asks for the next page at the end.
 */
export function useBookingPages(queryKey, fetchPage) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page < last.meta.last_page ? last.meta.page + 1 : undefined),
    placeholderData: (previous) => previous,
  });
  const rows = query.data?.pages.flatMap((page) => page.data) ?? [];
  const meta = query.data?.pages[0]?.meta;
  const total = meta?.total ?? 0;
  usePublishDrawerList(rows.map(bookingKey), { total: total || null, hasMore: Boolean(query.hasNextPage), loadMore: () => void query.fetchNextPage() });
  return { query, rows, total, meta };
}

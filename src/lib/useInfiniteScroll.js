'use client';

import { useEffect } from 'react';

export function useInfiniteScroll({ sentinel, scroller, query, ahead = 400, enabled = true, remountKey }) {
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    const el = sentinel.current;
    if (!enabled || !el || !hasNextPage) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !isFetchingNextPage) void fetchNextPage();
    }, { root: scroller.current, rootMargin: `0px 0px ${ahead}px 0px` });
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the refs are stable; remountKey re-attaches on purpose
  }, [enabled, hasNextPage, isFetchingNextPage, fetchNextPage, ahead, remountKey]);
}

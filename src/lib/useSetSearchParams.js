'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

/**
 * Changes the query of the page on view. Through the History API, which the router follows (useSearchParams updates):
 * no screen reads the query on the server, so a round trip to it would only delay what the change opens.
 */
export function useSetSearchParams() {
  const pathname = usePathname();
  const search = useSearchParams();

  return useCallback(
    (patch, mode = 'replace') => {
      const next = new URLSearchParams(search.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      const query = next.toString();
      window.history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, search],
  );
}

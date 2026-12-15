'use client';

import { createContext, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';

// Set by the booking drawer: called after a decision so the drawer can move on to the next booking in the list.
export const DrawerDecisionContext = createContext(null);

let current = null;
const listeners = new Set();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDrawerList() {
  return useSyncExternalStore(subscribe, () => current, () => null);
}

export function usePublishDrawerList(bookingKeys, { total = null, hasMore = false, loadMore } = {}) {
  const owner = useRef({});
  const loadMoreRef = useRef(loadMore);
  useLayoutEffect(() => {
    loadMoreRef.current = loadMore;
  });
  const signature = bookingKeys.filter(Boolean).join(',');

  useEffect(() => {
    current = {
      owner: owner.current,
      keys: signature ? signature.split(',') : [],
      total,
      hasMore,
      loadMore: () => loadMoreRef.current?.(),
    };
    emit();
  }, [signature, total, hasMore]);

  useEffect(() => {
    const mine = owner.current;
    return () => {
      if (current?.owner === mine) {
        current = null;
        emit();
      }
    };
  }, []);
}

export function placeInList(list, key) {
  if (!list) return null;
  const index = list.keys.indexOf(key);
  if (index < 0) return null;
  return {
    index,
    count: list.total ?? list.keys.length,
    previous: index > 0 ? list.keys[index - 1] : null,
    next: index < list.keys.length - 1 ? list.keys[index + 1] : null,
    nextNeedsLoad: index === list.keys.length - 1 && list.hasMore,
  };
}

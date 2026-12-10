'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { parseList } from './localList';

const EMPTY = [];
const cache = new Map();
const listeners = new Map();

function read(key) {
  if (!key) return EMPTY;
  if (cache.has(key)) return cache.get(key);
  let value = EMPTY;
  try {
    value = parseList(window.localStorage.getItem(key));
  } catch {
    value = EMPTY;
  }
  cache.set(key, value);
  return value;
}

function notify(key) {
  for (const listener of listeners.get(key) ?? []) listener();
}

function write(key, next) {
  cache.set(key, next);
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // storage full or blocked: the list still works for this visit
  }
  notify(key);
}

// another tab changed the same list
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === null) {
      // localStorage.clear() in another tab: every list is gone
      const keys = [...cache.keys(), ...listeners.keys()];
      cache.clear();
      for (const key of new Set(keys)) notify(key);
      return;
    }
    if (!cache.has(event.key)) return;
    cache.delete(event.key);
    notify(event.key);
  });
}

/** A list stored in localStorage under `key` (from listKey), shared live by every component that reads it. */
export function useLocalList(key) {
  const subscribe = useCallback(
    (listener) => {
      if (!key) return () => {};
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(listener);
      return () => listeners.get(key)?.delete(listener);
    },
    [key],
  );
  const list = useSyncExternalStore(subscribe, () => read(key), () => EMPTY);
  const update = useCallback(
    (change) => {
      if (!key) return;
      const current = read(key);
      const next = change(current);
      if (next !== current) write(key, next);
    },
    [key],
  );
  return [list, update];
}

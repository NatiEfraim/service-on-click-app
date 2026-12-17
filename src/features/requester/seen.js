'use client';

import { useSyncExternalStore } from 'react';
import { isTutorialMode } from '@/lib/tutorialMode';

const KEY = 'requester-seen-v1';

let cache;
const listeners = new Set();

function read() {
  if (cache !== undefined) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? JSON.parse(raw) : null;
  } catch {
    cache = null;
  }
  return cache;
}

function write(next) {
  if (isTutorialMode()) return; // dummy requests are never remembered
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
  }
  for (const listener of listeners) listener();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const statusKey = (row) => String(row.status ?? row.statusId ?? '');

export function useSeen() {
  return useSyncExternalStore(subscribe, read, () => null);
}

export function rememberFirstVisit(rows) {
  if (read() !== null) return;
  write(Object.fromEntries(rows.map((row) => [row.id, statusKey(row)])));
}

export function isChanged(seen, row) {
  return seen !== null && seen[row.id] !== statusKey(row);
}

export function markSeen(rows) {
  const current = read() ?? {};
  const next = { ...current };
  let changed = false;
  for (const row of rows) {
    const key = statusKey(row);
    if (next[row.id] !== key) {
      next[row.id] = key;
      changed = true;
    }
  }
  if (changed || read() === null) write(next);
}

const CELEBRATED_KEY = 'requester-celebrated-v2';
export const celebrationKey = (row) => JSON.stringify([row.id, statusKey(row), row.updatedAt ?? null]);

function readCelebrated() {
  try {
    return new Set(JSON.parse(window.localStorage.getItem(CELEBRATED_KEY) ?? '[]'));
  } catch {
    return new Set();
  }
}

export function wasCelebrated(key) {
  return readCelebrated().has(key);
}

export function markCelebrated(key) {
  if (isTutorialMode()) return;
  const keys = readCelebrated();
  keys.delete(key);
  keys.add(key);
  try {
    window.localStorage.setItem(CELEBRATED_KEY, JSON.stringify([...keys].slice(-500)));
  } catch {
  }
}

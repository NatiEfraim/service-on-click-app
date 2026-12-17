'use client';

import { useSyncExternalStore } from 'react';

// per user: { welcomed: boolean, done: string[] }
const keyFor = (userId) => `tutorials-v1:${userId}`;
const EMPTY = { welcomed: false, done: [] };

const cache = new Map();
const listeners = new Set();

function readProgress(userId) {
  if (cache.has(userId)) return cache.get(userId);
  let value = EMPTY;
  try {
    const raw = window.localStorage.getItem(keyFor(userId));
    if (raw) value = { ...EMPTY, ...JSON.parse(raw) };
  } catch {
  }
  cache.set(userId, value);
  return value;
}

function write(userId, next) {
  cache.set(userId, next);
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(next));
  } catch {
  }
  for (const listener of listeners) listener();
}

export function markWelcomed(userId) {
  const current = readProgress(userId);
  if (!current.welcomed) write(userId, { ...current, welcomed: true });
}

export function markDone(userId, tutorialId) {
  const current = readProgress(userId);
  if (!current.done.includes(tutorialId)) write(userId, { ...current, done: [...current.done, tutorialId] });
}

/** tests only */
export function resetProgressCache() {
  cache.clear();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// server snapshot: "welcomed" so nothing auto-opens before the browser storage is read
const SERVER = { welcomed: true, done: [] };
const NOBODY = SERVER;

export function useProgress(userId) {
  return useSyncExternalStore(subscribe, () => (userId ? readProgress(userId) : NOBODY), () => SERVER);
}

// who asked for the picker: the nav button and the host live in different places of the top bar
let pickerOpen = false;
const pickerListeners = new Set();
export function setTutorialsOpen(open) {
  pickerOpen = open;
  for (const listener of pickerListeners) listener();
}
export function useTutorialsOpen() {
  return useSyncExternalStore(
    (listener) => {
      pickerListeners.add(listener);
      return () => pickerListeners.delete(listener);
    },
    () => pickerOpen,
    () => false,
  );
}

/** For tests: the stored progress of one user. */
export const progressOf = (userId) => readProgress(userId);

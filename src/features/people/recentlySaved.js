import { useSyncExternalStore } from 'react';

const MARK_MS = 10000;
const marks = new Map();

const pending = new Map();
const listeners = new Set();
function notify() {
  for (const listener of listeners) listener();
}

export function markSaved(uuid, now = Date.now()) {
  marks.set(uuid, now + MARK_MS);
  clearTimeout(pending.get(uuid));
  pending.set(uuid, setTimeout(() => resolvePending(uuid), MARK_MS));
  notify();
}

export function isFreshlySaved(uuid, now = Date.now()) {
  const until = marks.get(uuid);
  if (until === undefined) return false;
  if (until < now) {
    marks.delete(uuid);
    return false;
  }
  return true;
}

export function clearSaved(uuid) {
  marks.delete(uuid);
}

export function isPending(uuid) {
  return pending.has(uuid);
}

export function resolvePending(uuid) {
  if (!pending.has(uuid)) return;
  clearTimeout(pending.get(uuid));
  pending.delete(uuid);
  notify();
}

export function settlePending(uuid) {
  setTimeout(() => resolvePending(uuid), 0);
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePendingRoles(uuid) {
  return useSyncExternalStore(subscribe, () => pending.has(uuid), () => false);
}

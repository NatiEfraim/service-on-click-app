import { useSyncExternalStore } from 'react';

// Users whose permissions were just saved in this tab. The users table animates a row's chip change only for these,
// so a refetch that changes other rows (another admin, a renamed domain) stays still. Marks expire on their own.
const MARK_MS = 10000;
const marks = new Map();

// "Pending" is separate from "freshly saved": a saved row whose new roles are still on their way (its roles cell
// shows a spinner). It ends when the refetched rows for it land, when the refetch settles (also with no change or on
// error), or after MARK_MS. Subscribers hear every change (useSyncExternalStore).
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

// the refetch settled: wait one task first, so the query's own (setTimeout-batched) render with the new rows lands
// before the spinner goes, and the old chips never flash back at full strength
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

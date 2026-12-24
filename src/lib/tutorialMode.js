import { useSyncExternalStore } from 'react';

/*
 * Tutorial mode: while on, every API request is answered by the tutorial's local adapter (dummy data) and nothing
 * reaches the network (see the request interceptor in lib/api/client.js).
 * The dummy bookings carry ids that start with TUTORIAL_ID_MARK; outside tutorial mode a request naming one is refused,
 * so a tutorial action that fires late (an undo toast running out after exit) can never reach the real server.
 */
export const TUTORIAL_ID_MARK = 'ffffffff-ffff-4fff-8fff-';

let adapter = null;
const listeners = new Set();

export function isTutorialMode() {
  return adapter !== null;
}

export function tutorialAdapter() {
  return adapter;
}

export function enterTutorialMode(nextAdapter) {
  adapter = nextAdapter;
  for (const listener of listeners) listener();
}

export function exitTutorialMode() {
  adapter = null;
  for (const listener of listeners) listener();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTutorialMode() {
  return useSyncExternalStore(subscribe, isTutorialMode, () => false);
}

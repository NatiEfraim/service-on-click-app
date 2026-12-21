import { useSyncExternalStore } from 'react';

/*
 * Tutorial mode: while on, every API request is answered by the tutorial's local adapter (dummy data) and nothing
 * reaches the network (see the request interceptor in lib/api/client.js).
 * The dummy bookings carry ids that start with TUTORIAL_ID_MARK; outside tutorial mode a request naming one is refused,
 * so a tutorial action that fires late (an undo toast running out after exit) can never reach the real server.
 */
export const TUTORIAL_ID_MARK = 'ffffffff-ffff-4fff-8fff-';

let adapter = null;

/*
 * Read-only configuration a tutorial screen shows as it really is (a domain's settings, targets, select options, units,
 * ranks), and the main screen and dashboards a tutorial can start from. A tutorial never asks the server for it: the
 * last real answer, kept here as the real screens read it, is used instead (lib/api/client.js keeps it;
 * features/tutorials/fixtures.js answers from it).
 */
export const CONFIG_GETS = [
  /^\/bookings-approver-management\/settings\/\d+\/\d+$/,
  /^\/bookings-admin-management\/targets$/,
  /^\/bookings-(super-)?admin-management\/get-select-options\/\d+$/,
  /^\/bookings-super-admin-management\/org(\/vatican-units|\/ranks)?$/,
  /^\/bookings-super-admin-management\/org\/(units|departments)\/\d+\/booking-types$/,
  /^\/bookings-admin-management\/users\/ranks$/,
  /^\/requester\/ranks$/,
  /^\/bookings-admin-management\/home$/,
  /^\/bookings-approver-management\/(statistics|domain-dashboard|bottlenecks|dashboard\/barber-booking)$/,
];
const pathOf = (url = '') => url.split('?')[0].replace(/^\/api/, '');
export const isConfigGet = (method, url) => String(method ?? 'get').toLowerCase() === 'get' && CONFIG_GETS.some((pattern) => pattern.test(pathOf(url)));
const remembered = new Map();
const keyOf = (url, params) => `${pathOf(url)}?${JSON.stringify(params ?? {})}`;
/** A real answer to a configuration GET, kept for the tutorials (outside tutorial mode only). */
export function rememberConfig(config, data) {
  if (adapter === null && isConfigGet(config.method, config.url)) remembered.set(keyOf(config.url, config.params), structuredClone(data));
}
/** The kept answer, or undefined when this screen was not opened for real yet. */
export function rememberedConfig(url, params) {
  const data = remembered.get(keyOf(url, params));
  return data === undefined ? undefined : structuredClone(data);
}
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

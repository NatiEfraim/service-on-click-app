import { useSyncExternalStore } from 'react';

export const TUTORIAL_ID_MARK = 'ffffffff-ffff-4fff-8fff-';

let adapter = null;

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
export function rememberConfig(config, data) {
  if (adapter === null && isConfigGet(config.method, config.url)) remembered.set(keyOf(config.url, config.params), structuredClone(data));
}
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

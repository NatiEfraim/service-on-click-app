import { ownerLabel } from './booking-owner';
import { TUTORIAL_ID_MARK } from './tutorialMode';

const RECENT_MAX = 5;
export const VIEW_NAME_MAX = 40;

export function listKey(name, userId) {
  return userId ? `soc:${name}:v1:${userId}` : null;
}

export function parseList(raw) {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object' && !Array.isArray(item)) : [];
  } catch {
    return [];
  }
}

/** Without entries of a tutorial's dummy bookings (an earlier version kept them); the same list when there are none. */
export function withoutTutorial(list) {
  const real = list.filter((item) => !String(item.key ?? '').startsWith(TUTORIAL_ID_MARK));
  return real.length === list.length ? list : real;
}

export function pushRecent(list, item, max = RECENT_MAX) {
  if (!item?.key) return list;
  return [item, ...list.filter((entry) => entry.key !== item.key)].slice(0, max);
}

export function removeByKey(list, key) {
  const next = list.filter((entry) => entry.key !== key);
  return next.length === list.length ? list : next;
}

export function recentFromBooking(booking, now = Date.now()) {
  if (!booking || booking.serial_number == null) return null;
  return {
    key: String(booking.uuid ?? booking.serial_number),
    serial: String(booking.serial_number),
    title: ownerLabel(booking),
    type: booking.booking_type_label ?? '',
    typeId: booking.booking_type_id ?? null,
    at: now,
  };
}

export const cleanViewName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, VIEW_NAME_MAX);

const sameName = (a, b) => cleanViewName(a).toLowerCase() === cleanViewName(b).toLowerCase();

export function viewNameError(list, name, exceptKey = null) {
  if (!cleanViewName(name)) return 'יש לתת שם לתצוגה.';
  if (list.some((view) => view.key !== exceptKey && sameName(view.name, name))) return 'כבר יש תצוגה בשם הזה.';
  return null;
}

export function addView(list, name, query, makeKey = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`) {
  return [{ key: makeKey(), name: cleanViewName(name), query: String(query ?? '') }, ...list];
}

export function renameView(list, key, name) {
  return list.map((view) => (view.key === key ? { ...view, name: cleanViewName(name) } : view));
}

export function viewQuery(search, drop = ['booking', 'page']) {
  const params = new URLSearchParams(search);
  for (const key of drop) params.delete(key);
  const entries = [...params.entries()].filter(([, value]) => value !== '').sort(([a], [b]) => a.localeCompare(b));
  return new URLSearchParams(entries).toString();
}

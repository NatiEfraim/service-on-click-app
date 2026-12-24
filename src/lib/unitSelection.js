/*
 * The site-wide unit selector: which units a person can choose from, what they chose (kept per user in localStorage),
 * and how the choice reaches a query. A choice is a sorted list of unit ids, or null for "all units".
 * The hook is useUnitSelection; scopedQuery is the one place that puts the units in the query key and the request.
 */

import { hashKey } from '@tanstack/react-query';
import { unitDisplayName } from './unitName';

const PREFIX = 'soc:units:';
const memory = new Map(); // a choice that storage refused, for this visit alone
const listeners = new Set();

export const ALL_UNITS = 'כל היחידות';

/** What the closed selector says of the picked units, out of `total`. */
export const unitsText = (picked, total) => (picked.length === 0 || picked.length === total ? ALL_UNITS : picked.length === 1 ? picked[0].name : `${picked.length} יחידות`);

const storeKey = (userKey) => `${PREFIX}${userKey}`;
const joined = (ids) => ids.join(',');

export const parseUnits = (raw) => [...new Set(String(raw ?? '').split(',').map(Number).filter((id) => Number.isInteger(id) && id > 0))];

/** The units a person may look at, their own first: every unit for a super admin, otherwise the units they hold roles in. */
export function availableUnits(me, catalog) {
  const ownId = me.user.unit_id ?? null;
  const units = catalog.units ?? [];
  const nameOf = (id) => unitDisplayName(units.find((unit) => unit.id === id));
  const held = me.is_super_admin
    ? units.map((unit) => ({ id: unit.id, name: unitDisplayName(unit) }))
    : [
        ...(ownId !== null && (me.permissions ?? []).length ? [{ id: ownId, name: nameOf(ownId) ?? me.user.unit_name }] : []),
        ...(me.view_as ? [] : (me.unit_roles ?? [])).filter((entry) => (entry.permissions ?? []).length).map((entry) => ({ id: entry.unit_id, name: nameOf(entry.unit_id) ?? entry.unit_name })),
      ];
  return held
    .filter((unit, index) => held.findIndex((other) => other.id === unit.id) === index)
    .map(({ id, name }) => ({ id, name: name || `יחידה ${id}`, own: id === ownId }))
    .sort((a, b) => Number(b.own) - Number(a.own));
}

/** The choice as it holds now: units no longer available are dropped; none or all of them is null. */
export function validSelection(picked, available) {
  if (available.length < 2) return null;
  const ids = available.map((unit) => unit.id).filter((id) => picked.includes(id));
  return ids.length === 0 || ids.length === available.length ? null : ids.sort((a, b) => a - b);
}

export function readUnits(userKey) {
  if (!userKey) return '';
  if (memory.has(userKey)) return memory.get(userKey); // storage refused the last choice: what it holds is older
  try {
    return window.localStorage.getItem(storeKey(userKey)) ?? '';
  } catch {
    return '';
  }
}

export function saveUnits(userKey, ids) {
  if (!userKey) return;
  const value = joined(ids ?? []);
  try {
    if (value) window.localStorage.setItem(storeKey(userKey), value);
    else window.localStorage.removeItem(storeKey(userKey));
    memory.delete(userKey);
  } catch {
    memory.set(userKey, value);
  }
  listeners.forEach((listener) => listener());
}

export function subscribeUnits(listener) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

const isScope = (part) => Boolean(part) && typeof part === 'object' && 'unitScope' in part;

/**
 * Query options narrowed to the chosen units: they join the end of the key (invalidating by prefix still works) and
 * queryFn gets them as `units`. When only the units change, what was on screen stays as a placeholder until the new
 * figures arrive, so a screen does not fall back to its skeleton; it dims it with .is-stale (isPlaceholderData).
 */
export function scopedQuery({ queryKey, queryFn, placeholderData, ...options }, selected) {
  const units = selected ? joined(selected) : undefined;
  return {
    ...options,
    queryKey: units ? [...queryKey, { unitScope: units }] : queryKey,
    queryFn: (context) => queryFn({ ...context, units }),
    placeholderData: (previous, query) => {
      if (placeholderData) return placeholderData(previous, query);
      const before = query?.queryKey.filter((part) => !isScope(part));
      return before && hashKey(before) === hashKey(queryKey) ? previous : undefined;
    },
  };
}

/**
 * A screen's own unit filter (a comma list) inside the choice. `units`: what is left of it, '' when that is no
 * narrowing; `outside`: the units it names that are not chosen (an old link), which the screen explains.
 */
export function unitsWithin(own, selected) {
  if (!selected) return { units: own, outside: [] };
  const ids = parseUnits(own);
  const inside = ids.filter((id) => selected.includes(id));
  return { units: inside.length === selected.length ? '' : joined(inside), outside: ids.filter((id) => !selected.includes(id)) };
}

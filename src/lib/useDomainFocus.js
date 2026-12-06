'use client';

import { useSyncExternalStore } from 'react';
import { isCommander } from '@/lib/nav';
import { useSession } from '@/providers/SessionProvider';

// A commander's own "show only these domains" choice, kept in this browser per user. It narrows the lists and the
// domain pickers only; it is a view filter, not a permission: the server still answers with everything the person
// may see when asked without it.

const KEY = (userId) => `soc:domain-focus:${userId}`;
const listeners = new Set();
const cache = new Map();

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const emit = () => listeners.forEach((listener) => listener());

function readSaved(userId) {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(KEY(userId)) ?? '';
}

export function useDomainFocus() {
  const { me, catalog } = useSession();
  const userId = me.user.uuid ?? me.user.personal_number;
  const allowed = me.is_super_admin ? catalog.booking_types.map((type) => type.id) : (me.managed_booking_types ?? []).map(Number);
  const available = Boolean(me.is_super_admin || isCommander(me)) && allowed.length > 1;

  const raw = useSyncExternalStore(subscribe, () => readSaved(userId), () => '');
  if (!cache.has(raw)) cache.set(raw, raw ? raw.split(',').map(Number).filter(Boolean) : []);
  const saved = cache.get(raw);
  const picked = available ? saved.filter((id) => allowed.includes(id)) : [];
  // nothing picked, or everything picked, means no filter
  const ids = picked.length && picked.length < allowed.length ? picked : null;

  const save = (next) => {
    const clean = [...new Set(next.map(Number))].filter((id) => allowed.includes(id));
    if (!clean.length || clean.length === allowed.length) window.localStorage.removeItem(KEY(userId));
    else window.localStorage.setItem(KEY(userId), clean.join(','));
    emit();
  };

  return {
    available,
    allowed,
    ids,
    save,
    clear: () => save([]),
    /** keeps only the focused domains of a list of types / ids (or all of them when there is no focus) */
    keep: (list, idOf = (item) => item.id ?? item) => (ids ? list.filter((item) => ids.includes(Number(idOf(item)))) : list),
    /** the `types` value to send: the picked filter when inside the focus, else the focus itself */
    types: (explicit = '') => {
      if (!ids) return explicit;
      const chosen = String(explicit || '').split(',').map(Number).filter((id) => ids.includes(id));
      return (chosen.length ? chosen : ids).join(',');
    },
  };
}

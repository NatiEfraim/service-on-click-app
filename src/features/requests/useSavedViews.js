'use client';

import { useCallback } from 'react';
import { addView, listKey, removeByKey, renameView } from '@/lib/localList';
import { useLocalList } from '@/lib/useLocalList';
import { useSession } from '@/providers/SessionProvider';

/** Named filter combinations of the requests screen, kept in this browser for this user. */
export function useSavedViews() {
  const { me } = useSession();
  const [items, update] = useLocalList(listKey('request-views', me?.user?.uuid ?? me?.user?.personal_number));
  const save = useCallback((name, query) => update((list) => addView(list, name, query)), [update]);
  const rename = useCallback((key, name) => update((list) => renameView(list, key, name)), [update]);
  const remove = useCallback((key) => update((list) => removeByKey(list, key)), [update]);
  return { items, save, rename, remove };
}

'use client';

import { useCallback } from 'react';
import { visibleTypesText } from '@/lib/hiddenTypes';
import { addView, listKey, removeByKey, renameView } from '@/lib/localList';
import { useLocalList } from '@/lib/useLocalList';
import { useSession } from '@/providers/SessionProvider';

function isShownView(view) {
  const types = new URLSearchParams(view.query).get('types');
  return !types || visibleTypesText(types) !== '';
}

export function useSavedViews() {
  const { me } = useSession();
  const [items, update] = useLocalList(listKey('request-views', me?.user?.uuid ?? me?.user?.personal_number));
  const save = useCallback((name, query) => update((list) => addView(list, name, query)), [update]);
  const rename = useCallback((key, name) => update((list) => renameView(list, key, name)), [update]);
  const remove = useCallback((key) => update((list) => removeByKey(list, key)), [update]);
  return { items: items.filter(isShownView), save, rename, remove };
}

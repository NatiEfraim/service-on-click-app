'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useSession } from '@/providers/SessionProvider';
import { useTutorialMode } from './tutorialMode';
import { availableUnits, parseUnits, readUnits, saveUnits, scopedQuery, subscribeUnits, validSelection } from './unitSelection';

/**
 * The units the whole site is narrowed to. `selected`: their ids, or null for all; `offered`: the units a screen may
 * offer now; `scoped(options)`: query options narrowed to them. A tutorial's dummy world always shows everything.
 */
export function useUnitSelection() {
  const { me, catalog } = useSession();
  const tutorial = useTutorialMode();
  const userKey = me.user.uuid ?? null;
  const saved = useSyncExternalStore(subscribeUnits, () => readUnits(userKey), () => '');

  const available = useMemo(() => availableUnits(me, catalog), [me, catalog]);
  const selected = useMemo(() => (tutorial ? null : validSelection(parseUnits(saved), available)), [tutorial, saved, available]);
  const offered = useMemo(() => (selected ? available.filter((unit) => selected.includes(unit.id)) : available), [selected, available]);
  const select = useCallback((ids) => {
    if (!tutorial) saveUnits(userKey, validSelection(ids ?? [], available));
  }, [tutorial, userKey, available]);
  const scoped = useCallback((options) => scopedQuery(options, selected), [selected]);

  return {
    available,
    offered,
    selected,
    units: selected?.join(',') ?? '',
    several: available.length > 1,
    includes: (unitId) => !selected || selected.includes(unitId),
    select,
    reset: () => select(null),
    scoped,
  };
}

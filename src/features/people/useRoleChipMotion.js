'use client';

import { useEffect, useState } from 'react';
import { clearSaved, isFreshlySaved, resolvePending } from './recentlySaved';
import { changedRows, withLeaving } from './roleChipDiff';
import { RESIZE_MS } from '@/lib/motion';
import { liveWindowMs } from './usePendingHold';

export const CHIP_OUT_MS = 180;
export const ROW_WASH_MS = 900;

export function useRoleChipMotion(rows, chipsOf) {
  const [state, setState] = useState(() => ({ rows, snapshot: changedRows(new Map(), rows, chipsOf).snapshot, live: new Map(), batch: 0 }));

  if (state.rows !== rows) {
    const { snapshot, changes } = changedRows(state.snapshot, rows, chipsOf, isFreshlySaved);
    const live = new Map(state.live);
    for (const [uuid, diff] of changes) live.set(uuid, { ...diff, batch: state.batch + 1 });
    setState({ rows, snapshot, live, batch: changes.size ? state.batch + 1 : state.batch });
  }

  const { batch } = state;
  useEffect(() => {
    if (!batch) return;
    for (const [uuid, entry] of state.live) if (entry.batch === batch) {
      clearSaved(uuid);
      resolvePending(uuid);
    }
    const drop = (keep) => setState((current) => ({ ...current, live: new Map([...current.live].flatMap(([uuid, entry]) => (entry.batch > batch ? [[uuid, entry]] : keep(entry) ? [[uuid, keep(entry)]] : []))) }));
    const out = setTimeout(() => drop((entry) => ({ ...entry, removed: [] })), CHIP_OUT_MS);
    const wash = setTimeout(() => drop(() => null), Math.max(ROW_WASH_MS, liveWindowMs(RESIZE_MS)));
    return () => {
      clearTimeout(out);
      clearTimeout(wash);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batch]);

  return {
    chipsFor: (row) => {
      const entry = state.live.get(row.uuid);
      const chips = withLeaving(chipsOf(row), entry?.removed ?? []);
      return chips.map((chip) => ({ ...chip, entering: Boolean(entry?.added.includes(chip.key)), twin: Boolean(entry && entry.batch % 2 === 0) }));
    },
    live: (row) => state.live.has(row.uuid),
    glideKey: (row) => state.live.get(row.uuid)?.batch ?? null,
    washClass: (row) => {
      const entry = state.live.get(row.uuid);
      return entry ? (entry.batch % 2 ? 'ppl-row-updated' : 'ppl-row-updated-b') : '';
    },
  };
}

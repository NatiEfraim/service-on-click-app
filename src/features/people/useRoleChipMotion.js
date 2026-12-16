'use client';

import { useEffect, useState } from 'react';
import { clearSaved, isFreshlySaved, resolvePending } from './recentlySaved';
import { changedRows, withLeaving } from './roleChipDiff';
import { RESIZE_MS } from '@/lib/motion';
import { liveWindowMs } from './usePendingHold';

// keep in step with .ppl-chip-out and .ppl-row-updated in people.css
export const CHIP_OUT_MS = 180;
export const ROW_WASH_MS = 900;

// Watches the users table's role chips. When a row that was already on screen gets different chips (a refetch after
// saving permissions), its new chips fade in, its removed chips fade out in place, and the row gets a short wash.
// First load, sorting, filtering and paging never animate: only a changed chip set of a row seen before does.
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
    // the row stays live until the wash, the spinner hold + fade-out, the glide and the reveal are all over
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
    // true while the row is animating a change; RoleChips glides chips only then
    live: (row) => state.live.has(row.uuid),
    // the save batch that changed the row while it is live, else null: RoleChips glides the row height once per batch
    glideKey: (row) => state.live.get(row.uuid)?.batch ?? null,
    // alternates per batch so a second save inside the wash restarts it
    washClass: (row) => {
      const entry = state.live.get(row.uuid);
      return entry ? (entry.batch % 2 ? 'ppl-row-updated' : 'ppl-row-updated-b') : '';
    },
  };
}

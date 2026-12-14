import { DEFAULT_TARGET_HOURS } from '@/lib/targets';

/**
 * "Usual" time for one stage. The drawer loads one request only, so there is no set of other requests to take a
 * per-stage median from, and the API returns no per-stage target. A stage is therefore "slow" when it took longer
 * than this fixed threshold: the site's default request target (48 hours, src/lib/targets.js).
 */
export const SLOW_STAGE_HOURS = DEFAULT_TARGET_HOURS;

export const isSlowStage = (hours, limit = SLOW_STAGE_HOURS) => Number.isFinite(hours) && hours > limit;

// Who did it: a name, or 'המערכת'. Never the internal user id in place of a missing name ('' = unknown).
export const actorOf = (entry) => entry.actor_name || (entry.source === 'system' ? 'המערכת' : '');

/**
 * Turns the status history (oldest first, as booking.history comes) into stages: each status held from its
 * occurred_at until the next entry. The last one is the current stage and runs until `now`, unless the request is
 * closed, when it has no duration. Entries without a readable time are dropped.
 */
export function stageTimes(history, { now = Date.now(), closed = false, limit = SLOW_STAGE_HOURS } = {}) {
  const rows = (Array.isArray(history) ? history : [])
    .map((entry) => ({ entry, at: Date.parse(entry?.occurred_at) }))
    .filter((row) => Number.isFinite(row.at))
    .sort((a, b) => a.at - b.at)
    // Handler assignments and field edits are logged with the same (or no) status: they are not a new stage.
    .filter((row) => row.entry?.status_id != null)
    .filter((row, index, all) => index === 0 || String(all[index - 1].entry.status_id) !== String(row.entry.status_id));
  return rows.map(({ entry, at }, index) => {
    const last = index === rows.length - 1;
    const end = last ? (closed ? null : now) : rows[index + 1].at;
    const hours = end == null ? null : Math.max(0, end - at) / 36e5;
    return {
      key: `${index}-${entry.status_id ?? ''}`,
      label: entry.status_label ?? '',
      actor: actorOf(entry),
      at: entry.occurred_at,
      hours,
      current: last && !closed,
      slow: isSlowStage(hours, limit),
    };
  });
}

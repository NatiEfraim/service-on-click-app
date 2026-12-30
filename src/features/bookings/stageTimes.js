import { DEFAULT_TARGET_HOURS } from '@/lib/targets';

export const SLOW_STAGE_HOURS = DEFAULT_TARGET_HOURS;

export const isSlowStage = (hours, limit = SLOW_STAGE_HOURS) => Number.isFinite(hours) && hours > limit;

export const actorOf = (entry) => entry.actor_name || (entry.source === 'system' ? 'המערכת' : '');

export function hoursUntilNext(history, index) {
  const next = history[index + 1];
  return next ? (Date.parse(next.occurred_at) - Date.parse(history[index].occurred_at)) / 36e5 : null;
}

export function stageTimes(history, { now = Date.now(), closed = false, limit = SLOW_STAGE_HOURS } = {}) {
  const rows = (Array.isArray(history) ? history : [])
    .map((entry) => ({ entry, at: Date.parse(entry?.occurred_at) }))
    .filter((row) => Number.isFinite(row.at))
    .sort((a, b) => a.at - b.at)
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

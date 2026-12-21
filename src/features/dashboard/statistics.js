import { STAGE_COLOR, statusTone } from '@/lib/labels';
import { CHART_STAGE_ORDER, chartStageCounts, chartStageLabel } from './constants';

/** What the main screen opens on: every domain of the person together (one domain is picked by its number). */
export const ALL_DOMAINS = 'all';
export const ALL_DOMAINS_NAME = 'כל התחומים';

const BARBER = 5;
const BARBER_APPROVED = 11;

const TONE_COLOR = { ok: 'var(--ok)', bad: 'var(--bad)', hold: 'var(--hold)', acc: 'var(--accent)', warn: 'var(--warn)' };

/** The figures of what is picked - one domain, or all of them together: { total, open, closed, overdue, by_status }. */
export function figuresOf(statistics, picked) {
  if (!statistics) return null;
  if (picked !== ALL_DOMAINS) return statistics.booking_types.find((type) => type.booking_type_id === picked) ?? null;
  const byStatus = {};
  for (const type of statistics.booking_types) {
    for (const [status, count] of Object.entries(type.by_status)) byStatus[status] = (byStatus[status] ?? 0) + count;
  }
  return { ...statistics.totals, by_status: byStatus };
}

/**
 * The open requests of the given domains ([{ booking_type_id, by_stage }]), by stage: [{ id, label, count, color, types }]
 * in the order of the stages, only stages that hold requests. types = the domains that have some there, which is what the
 * link to the list filters by.
 */
export function stageItems(domains) {
  const stages = new Map();
  const add = (id, type, count) => {
    const stage = stages.get(id) ?? { count: 0, types: [] };
    stages.set(id, { count: stage.count + count, types: [...stage.types, type] });
  };
  for (const { booking_type_id: type, by_stage: byStage } of domains ?? []) {
    for (const [id, count] of Object.entries(chartStageCounts(type, byStage))) if (count > 0) add(id, type, count);
  }
  return CHART_STAGE_ORDER.filter((id) => stages.has(id))
    .map((id) => {
      const { count, types } = stages.get(id);
      return { id, label: chartStageLabel(id, types[0]), count, color: STAGE_COLOR[id], types };
    });
}

/** Requests by status ({ status id: count }) as [{ id, label, count, color }], the most first, each under its display_name. */
export function statusItems(counts, catalog) {
  return Object.entries(counts ?? {})
    .map(([id, count]) => ({ id: Number(id), count }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ id, count }) => ({ id, label: catalog?.statuses?.find((status) => status.id === id)?.display_name ?? `סטטוס ${id}`, count, color: TONE_COLOR[statusTone(id)] }));
}

const query = (parts) => `/requests?${Object.entries(parts).filter(([, value]) => value !== '' && value != null).map(([key, value]) => `${key}=${value}`).join('&')}`;

/** The list of the requests in a stage of these domains. */
export function stageHref({ id, types }) {
  if (id === 'closed') return query({ view: 'open', types: BARBER, statuses: BARBER_APPROVED });
  return query({ view: 'open', types: types.join(','), stage: id });
}

/** The list of the requests in a status, open or closed, of what is picked. */
export function statusHref(status, picked) {
  return query({ view: 'all', types: picked === ALL_DOMAINS ? '' : picked, statuses: status });
}

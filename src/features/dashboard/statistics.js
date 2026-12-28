import { STAGE_COLOR, statusTone } from '@/lib/labels';
import { CHART_STAGE_ORDER, chartStageCounts, chartStageLabel } from './constants';

export const ALL_DOMAINS = 'all';
export const ALL_DOMAINS_NAME = 'כל התחומים';

const BARBER = 5;
const BARBER_APPROVED = 11;

const TONE_COLOR = { ok: 'var(--ok)', bad: 'var(--bad)', hold: 'var(--hold)', acc: 'var(--accent)', warn: 'var(--warn)' };

export function figuresOf(statistics, picked) {
  if (!statistics) return null;
  if (picked !== ALL_DOMAINS) return statistics.booking_types.find((type) => type.booking_type_id === picked) ?? null;
  const byStatus = {};
  for (const type of statistics.booking_types) {
    for (const [status, count] of Object.entries(type.by_status)) byStatus[status] = (byStatus[status] ?? 0) + count;
  }
  return { ...statistics.totals, by_status: byStatus };
}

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

export const statusName = (catalog, id) => catalog?.statuses?.find((status) => status.id === id)?.display_name ?? `סטטוס ${id}`;

export function statusItems(counts, catalog) {
  return Object.entries(counts ?? {})
    .map(([id, count]) => ({ id: Number(id), count }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ id, count }) => ({ id, label: statusName(catalog, id), count, color: TONE_COLOR[statusTone(id)] }));
}

const query = (parts) => `/requests?${Object.entries(parts).filter(([, value]) => value !== '' && value != null).map(([key, value]) => `${key}=${value}`).join('&')}`;

export function stageHref({ id, types }) {
  if (id === 'closed') return query({ view: 'open', types: BARBER, statuses: BARBER_APPROVED });
  return query({ view: 'open', types: types.join(','), stage: id });
}

export function statusHref(status, picked) {
  return query({ view: 'all', types: picked === ALL_DOMAINS ? '' : picked, statuses: status });
}

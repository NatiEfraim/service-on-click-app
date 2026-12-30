import { isHoldStatus, stationOf } from '@/lib/booking-workflow';
import { visibleTypesText } from '@/lib/hiddenTypes';
import { STAGE_FILTER_ORDER } from '@/lib/labels';
import { hasOwnRoute, ROUTE_STAGE_ORDER, routeStageOf } from '@/lib/routeTypes';
import { topicHandlerRole } from '@/lib/topicTypes';

const COMMON_STATUSES = [1, 15, 16, 3, 4, 5, 6, 7];
const TERMINAL = new Set([4, 5, 6, 7, 12, 13, 105]);
const FILTER_ORDER = [...STAGE_FILTER_ORDER, 'topic_handler', ...ROUTE_STAGE_ORDER, 'closed'];

export function workflowFilterOptions(me, catalog, selectedTypes = '') {
  const permitted = new Set((me.managed_booking_types ?? []).map(Number));
  const selected = String(selectedTypes).split(',').filter(Boolean).map(Number);
  const types = (catalog.booking_types ?? []).filter((type) => (me.is_super_admin || permitted.has(Number(type.id))) && (!selected.length || selected.includes(Number(type.id))));
  const stages = new Set();
  const statuses = new Set();
  for (const type of types) {
    const barber = type.name === 'barber_booking' || Number(type.id) === 5;
    const ids = (catalog.booking_type_statuses?.[String(type.id)] ?? (barber ? [1, 6, 11, 12, 13] : COMMON_STATUSES)).map(Number);
    if (topicHandlerRole(type.id)) stages.add('topic_handler');
    if (hasOwnRoute(type.id, catalog)) {
      for (const id of ids) {
        statuses.add(id);
        stages.add(routeStageOf(id, type.id, catalog));
      }
      continue;
    }
    for (const id of ids) {
      statuses.add(id);
      if (barber) stages.add(TERMINAL.has(id) || id === 11 ? 'closed' : 'barber');
      else if (!isHoldStatus(id, type.id)) stages.add(stationOf(id, type.id));
    }
  }
  return {
    stages: FILTER_ORDER.filter((stage) => stages.has(stage)),
    statuses: (catalog.statuses ?? []).filter((status) => statuses.has(Number(status.id))),
  };
}

export function normalizeWorkflowFilters(filters, me, catalog) {
  const types = visibleTypesText(filters.types);
  const options = workflowFilterOptions(me, catalog, types);
  const validStatuses = new Set(options.statuses.map((status) => String(status.id)));
  return { ...filters,
    types,
    stage: options.stages.includes(filters.stage) ? filters.stage : '',
    statuses: String(filters.statuses ?? '').split(',').filter((id) => validStatuses.has(id)).join(','),
  };
}

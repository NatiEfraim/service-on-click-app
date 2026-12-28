import { STAGE_ORDER, STAGE_SHORT } from '@/lib/labels';
import { hasOwnRoute, ROUTE_STAGE_ORDER, routeStages } from '@/lib/routeTypes';
import { topicHandlerName } from '@/lib/topicTypes';

export const CHART_STAGE_ORDER = ['topic_handler', ...STAGE_ORDER, ...ROUTE_STAGE_ORDER, 'closed'];

export function chartStageLabel(stage, bookingTypeId) {
  if (stage === 'closed') return 'תור שאושר';
  return stage === 'topic_handler' ? topicHandlerName(bookingTypeId) ?? STAGE_SHORT.topic_handler : STAGE_SHORT[stage];
}

export function chartStageCounts(bookingTypeId, stages) {
  if (!topicHandlerName(bookingTypeId)) return stages;
  const { vice_approver = 0, approver = 0, ...remaining } = stages;
  return { ...remaining, topic_handler: vice_approver + approver };
}

export const SEVERITY = {
  critical: { label: 'חריגה', tone: 'bad' },
  warning: { label: 'קרוב ליעד', tone: 'warn' },
  ok: { label: 'תקין', tone: 'ok' },
  no_target: { label: 'ללא יעד', tone: '' },
};

export const ALL_WINDOW_DAYS = 365;

export const WINDOWS = [
  { value: '7', label: 'שבוע' },
  { value: '30', label: '30 ימים' },
  { value: '90', label: 'רבעון' },
  { value: String(ALL_WINDOW_DAYS), label: 'הכל' },
];

export const DEFAULT_WINDOW_DAYS = 30;

export const APPROVAL_STAGES = ['control_officer', 'vice_approver', 'approver', 'barber', 'interview_assignment', 'interviewed', 'infosec_approval', 'service_desk_queue'];

const BARBER_TYPE = 5;

export function handlerStagesOf(permissions, bookingTypeIds) {
  const holds = (role, types = bookingTypeIds) => types.some((id) => permissions.includes(`${role}_${id}`));
  const officer = ['transportation_control_officer', 'out_unit_food_control_officer', 'in_unit_food_control_officer'].some((role) => holds(role));
  const chain = holds('vice_approver', bookingTypeIds.filter((id) => id !== BARBER_TYPE)) ? ['vice_approver'] : officer ? ['control_officer'] : [];
  const stages = holds('barber') ? [...chain, 'barber'] : chain;
  return stages.length ? stages : ['vice_approver'];
}

export const PIPELINE_STAGES = ['control_officer', 'vice_approver', 'approver', 'barber', 'supplier_approval', 'supplier_number', 'realization', ...ROUTE_STAGE_ORDER];

const STAGE_STATUSES = {
  control_officer: [14, 17, 18],
  vice_approver: [15, 16],
  approver: [3, 4],
  barber: [11, 12],
  supplier_approval: [8, 9],
  supplier_number: [10],
  realization: [5, 7],
  interview_assignment: [101],
  interview_scheduled: [102],
  interviewed: [103],
  awaiting_clearance: [104],
  infosec_approval: [152],
  service_desk_queue: [1],
  service_desk_handling: [151],
};

export function pipelineStagesFor(bookingTypeIds, catalog) {
  const reachableOf = (ids) => ids.flatMap((id) => catalog?.booking_type_statuses?.[String(id)] ?? []);
  const generic = reachableOf(bookingTypeIds.filter((id) => !hasOwnRoute(id, catalog)));
  const route = reachableOf(bookingTypeIds.filter((id) => hasOwnRoute(id, catalog)));
  if (generic.length === 0 && route.length === 0) return PIPELINE_STAGES;
  return PIPELINE_STAGES.filter((stage) => STAGE_STATUSES[stage].some((status) => (ROUTE_STAGE_ORDER.includes(stage) ? route : generic).includes(status)));
}

export const FOLDED_INTO = { supplier_files: 'supplier_approval' };

export const BOTTLENECK_ROWS = 8;

export const STAT_COLOR = { open: '#3D314A', awaiting: '#2E7470', overdue: '#B4423A', stale: '#B08A3E' };

export function workflowColumns(bookingTypeId, catalog, stages, order) {
  if (hasOwnRoute(bookingTypeId, catalog)) {
    const own = routeStages(bookingTypeId, catalog);
    return order.filter((id) => own.includes(id) || (stages[id] ?? 0) > 0);
  }
  const workflow = bookingTypeId == null ? order : pipelineStagesFor([bookingTypeId], catalog);
  if (topicHandlerName(bookingTypeId)) {
    return order.filter((id) => id === 'topic_handler' || id === 'realization' || (stages[id] ?? 0) > 0);
  }
  return order.filter((id) => workflow.includes(id) || (id === 'supplier_files' && workflow.includes('supplier_approval')) || (stages[id] ?? 0) > 0);
}

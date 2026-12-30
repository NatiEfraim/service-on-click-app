import { STAGE_ORDER, STAGE_SHORT } from '@/lib/labels';
import { ROUTE_STAGE_ORDER } from '@/lib/routeTypes';
import { topicHandlerName } from '@/lib/topicTypes';

export const CHART_STAGE_ORDER = ['topic_handler', ...STAGE_ORDER, ...ROUTE_STAGE_ORDER, 'closed'];

export function chartStageLabel(stage, bookingTypeId) {
  if (stage === 'closed') return 'תור שאושר';
  return stage === 'topic_handler' ? topicHandlerName(bookingTypeId) ?? STAGE_SHORT.topic_handler : STAGE_SHORT[stage];
}

export function chartStageCounts(bookingTypeId, stages) {
  if (!topicHandlerName(bookingTypeId)) return stages;
  const { approver = 0, ...remaining } = stages;
  return { ...remaining, topic_handler: approver };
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

export const APPROVAL_STAGES = ['control_officer', 'approver', 'barber', 'interview_assignment', 'interviewed', 'infosec_approval', 'service_desk_queue'];

const BARBER_TYPE = 5;
const OFFICER_ROLES = ['transportation_control_officer', 'out_unit_food_control_officer', 'in_unit_food_control_officer'];

export function handlerStagesOf(permissions, bookingTypeIds) {
  const holds = (role, types = bookingTypeIds) => types.some((id) => permissions.includes(`${role}_${id}`));
  const stages = [
    ...(OFFICER_ROLES.some((role) => holds(role)) ? ['control_officer'] : []),
    ...(holds('vice_approver', bookingTypeIds.filter((id) => id !== BARBER_TYPE)) ? ['approver', 'realization'] : []),
    ...(holds('barber') ? ['barber'] : []),
  ];
  return stages.length ? stages : ['approver'];
}

export function openStagesOf(bookingTypeId, catalog) {
  const stages = (catalog?.workflows?.[String(bookingTypeId)]?.stations ?? []).map((station) => station.id).filter((id) => id !== 'closed');
  return topicHandlerName(bookingTypeId) ? stages.map((id) => (id === 'approver' ? 'topic_handler' : id)) : stages;
}

export const BOTTLENECK_ROWS = 8;

export const STAT_COLOR = { open: '#3D314A', awaiting: '#2E7470', overdue: '#B4423A', stale: '#B08A3E' };

export function workflowColumns(bookingTypeId, catalog, stages, order) {
  const own = openStagesOf(bookingTypeId, catalog);
  return order.filter((id) => own.includes(id) || (stages[id] ?? 0) > 0);
}

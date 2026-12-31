import { routeFor, WAITS_FOR } from '@/features/bookings/route';
import { actionTone, ROLE_NAME, STAGE_COLOR, statusTone } from '@/lib/labels';
import { routeRoleLabel } from '@/lib/routeTypes';
import { topicHandlerRole, topicStatusLabel } from '@/lib/topicTypes';
import { stageHref, statusName } from './statistics';

const RECEIVED = 'received';
const CLOSED = 'closed';
const COMMANDER_ROLES = ['admin', 'admin_ict', 'admin_infosec'];
export const WAIT_STATUSES = [8, 9, 10, 19];

const workflowOf = (bookingTypeId, catalog) => catalog?.workflows?.[String(bookingTypeId)] ?? null;
const stationKey = (id) => (id === 'handler' ? 'approver' : id);
const sum = (counts) => Object.values(counts).reduce((total, count) => total + count, 0);

export function workflowSteps(bookingTypeId, catalog, figures = null) {
  const workflow = workflowOf(bookingTypeId, catalog);
  if (!workflow) return [];
  const served = new Map(workflow.stations.map((station) => [station.id, station]));

  return routeFor({ booking_type_id: bookingTypeId }, catalog).map((place) => {
    const id = stationKey(place.id);
    const step = { id, label: place.label, color: STAGE_COLOR[id] ?? 'var(--accent)' };
    const station = served.get(id);
    if (!station) return { ...step, count: id === RECEIVED ? figures?.opened ?? 0 : 0, statuses: [], moves: [] };

    const counts = figures?.stations?.[id] ?? {};
    const always = [...station.status_ids, ...station.wait_status_ids];
    const others = Object.keys(counts).map(Number).filter((statusId) => !always.includes(statusId) && counts[statusId] > 0);
    const statuses = [...always, ...others].map((statusId) => ({
      id: statusId,
      label: topicStatusLabel(statusId, bookingTypeId) ?? statusName(catalog, statusId),
      tone: statusTone(statusId),
      waits: station.wait_status_ids.includes(statusId),
      count: counts[statusId] ?? 0,
    }));
    return { ...step, count: sum(counts), statuses, moves: station.moves };
  });
}

const isOpenStep = (step) => step.id !== RECEIVED && step.id !== CLOSED;

export const openCountOf = (steps) => steps.filter(isOpenStep).reduce((total, step) => total + step.count, 0);

export function stepHref(step, bookingTypeId) {
  if (!isOpenStep(step) || !step.count) return null;
  return stageHref({ id: step.id === 'approver' && topicHandlerRole(bookingTypeId) ? 'topic_handler' : step.id, types: [bookingTypeId] });
}

export function stepStatusHref(step, status, bookingTypeId) {
  if (!isOpenStep(step) || !status.count) return null;
  return `/requests?view=open&types=${bookingTypeId}&statuses=${status.id}${status.waits ? `&stage=${step.id}` : ''}`;
}

export function waitingOutside(workflow) {
  const counts = {};
  for (const { stations } of workflow?.booking_types ?? []) {
    for (const statuses of Object.values(stations)) {
      for (const id of WAIT_STATUSES) if (statuses[id]) counts[id] = (counts[id] ?? 0) + statuses[id];
    }
  }
  return { total: sum(counts), parts: WAIT_STATUSES.filter((id) => counts[id]).map((id) => `${counts[id]} ${WAITS_FOR[id]}`) };
}

export const hasOutsideWaits = (bookingTypeId, catalog) => (workflowOf(bookingTypeId, catalog)?.stations ?? []).some((station) => station.wait_status_ids.length > 0);

export function fullRoute(bookingTypeId, catalog) {
  const steps = workflowSteps(bookingTypeId, catalog);
  const every = steps.flatMap((step) => step.moves);
  const commander = COMMANDER_ROLES.find((role) => every.length > 0 && every.every((move) => move.roles.includes(role))) ?? null;
  const nameOf = (role) => routeRoleLabel(role, bookingTypeId, catalog) ?? ROLE_NAME[role] ?? role;
  const whoOf = (roles) => {
    const others = roles.filter((role) => role !== commander);
    return [...new Set((others.length ? others : roles).map(nameOf))];
  };
  const labelOf = Object.fromEntries(steps.map((step) => [step.id, step.label]));

  return {
    commander: commander ? nameOf(commander) : null,
    requesterCancel: workflowOf(bookingTypeId, catalog)?.requester_cancel ?? null,
    hasWaits: hasOutsideWaits(bookingTypeId, catalog),
    steps: steps.map((step) => {
      const waitIds = step.statuses.filter((status) => status.waits).map((status) => status.id);
      const waits = step.moves.filter((move) => waitIds.includes(move.status_id));
      return {
        ...step,
        moves: [
          ...step.moves.filter((move) => !waits.includes(move)).map((move) => ({ id: move.status_id, label: move.label, tone: actionTone(move), who: whoOf(move.roles), to: labelOf[move.to] ?? null })),
          ...(waits.length ? [{ id: 'waits', label: `המתנה: ${waits.map((move) => WAITS_FOR[move.status_id]).join(', ')}`, tone: 'hold', who: whoOf(waits[0].roles), to: null }] : []),
        ],
      };
    }),
  };
}

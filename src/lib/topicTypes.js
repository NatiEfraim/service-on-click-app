import { hasOwnRoute, routeStatusLabel } from './routeTypes';

export const INFOSEC_TYPES = [14, 15, 16];
export const ICT_TYPES = [20, 21, 22, 23, 24, 25, 26];

export function topicOf(bookingTypeId) {
  const id = Number(bookingTypeId);
  if (INFOSEC_TYPES.includes(id)) return 'infosec';
  if (ICT_TYPES.includes(id)) return 'ict';
  return null;
}

export const isTopicType = (bookingTypeId) => topicOf(bookingTypeId) !== null;

export function topicHandlerRole(bookingTypeId) {
  if (hasOwnRoute(bookingTypeId)) return null;
  return topicOf(bookingTypeId) === 'infosec' ? 'infosec_officer' : null;
}

/** The types one officer handles from the request to the approval, and the statuses of a request that is with them. */
export const TOPIC_HANDLER_TYPES = INFOSEC_TYPES.filter((id) => topicHandlerRole(id) !== null);
const TOPIC_HANDLER_STATUSES = [1, 2, 15, 16];

/**
 * The officer's one stage, as the calls list is asked for it: to the server it is two stages (vice_approver, approver) and
 * it takes one at a time, so the requests are asked for by their types and statuses.
 */
export function topicHandlerQuery(types = '', statuses = '') {
  const picked = (list, own) => {
    const chosen = String(list ?? '').split(',').filter(Boolean).map(Number);
    return chosen.length ? own.filter((id) => chosen.includes(id)) : own;
  };
  const within = picked(statuses, TOPIC_HANDLER_STATUSES);
  return {
    types: picked(types, TOPIC_HANDLER_TYPES).join(','),
    // a status that is not of this stage is asked together with the stage: nothing is in both, so the list is empty
    ...(within.length ? { stage: '', statuses: within.join(',') } : { stage: 'approver', statuses }),
  };
}

const HANDLER_NAME = { infosec_officer: 'קצין ביטחון מידע' };

export function topicHandlerName(bookingTypeId) {
  const role = topicHandlerRole(bookingTypeId);
  return role ? HANDLER_NAME[role] : null;
}

export function topicStatusLabel(statusId, bookingTypeId) {
  if (hasOwnRoute(bookingTypeId)) return routeStatusLabel(statusId, bookingTypeId);
  const handler = topicHandlerName(bookingTypeId);
  if (!handler) return null;
  const labels = {
    1: 'הקריאה נשלחה',
    2: `בטיפול ${handler}`,
    15: `בטיפול ${handler}`,
    16: `בטיפול ${handler} - לקראת ביטול`,
    3: `אושרה ע"י ${handler}`,
    5: 'סיום טיפול',
    4: `נדחתה ע"י ${handler}`,
    7: `בוטלה ע"י ${handler}`,
    6: 'בוטלה ע"י המבקש',
  };
  return labels[Number(statusId)] ?? null;
}

function topicActionLabel(statusId) {
  const labels = {
    15: 'העברה לאישור סופי',
    16: 'העברה לדחייה סופית',
    3: 'אישור סופי',
    4: 'דחייה סופית',
    7: 'ביטול',
    5: 'סיום טיפול',
  };
  return labels[Number(statusId)] ?? null;
}

function routeBooking(booking) {
  const typeId = booking.booking_type_id;
  const statusLabel = routeStatusLabel(booking.status_id, typeId);
  const history = Array.isArray(booking.history) ? booking.history.map((entry) => ({ entry, label: routeStatusLabel(entry.status_id, typeId) })) : null;
  if (!statusLabel && !history?.some((row) => row.label)) return booking;
  return {
    ...booking,
    topic_named: true,
    status_label: statusLabel ?? booking.status_label,
    ...(history ? { history: history.map(({ entry, label }) => (label ? { ...entry, status_label: label } : entry)) } : {}),
  };
}

export function topicBooking(booking) {
  if (!booking || booking.topic_named) return booking;
  if (hasOwnRoute(booking.booking_type_id)) return routeBooking(booking);
  const handler = topicHandlerName(booking.booking_type_id);
  if (!handler) return booking;
  const closed = booking.stage === 'closed';
  const statusLabel = topicStatusLabel(booking.status_id, booking.booking_type_id) ?? booking.status_label;
  return {
    ...booking,
    topic_named: true,
    status_label: statusLabel,
    stage_label: closed ? statusLabel : booking.stage === 'realization' ? 'מימוש וסגירה' : `בטיפול ${handler}`,
    actions: Array.isArray(booking.actions)
      ? booking.actions.map((action) => ({ ...action, label: topicActionLabel(action.status_id) ?? action.label }))
      : booking.actions,
    history: Array.isArray(booking.history)
      ? booking.history.map((entry) => ({ ...entry, status_label: topicStatusLabel(entry.status_id, booking.booking_type_id) ?? entry.status_label }))
      : booking.history,
  };
}

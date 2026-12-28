import { isCancellationRequest } from './booking-workflow';
import { hasOwnRoute } from './routeTypes';

export function bookingActions(actions) {
  const decisions = actions.filter((action) => [3, 4].includes(action.status_id));
  if (!decisions.length) return actions;
  return [...decisions.sort((a, b) => a.status_id - b.status_id), ...actions.filter((action) => ![3, 4].includes(action.status_id))];
}

export function orderedActions(booking) {
  const actions = Array.isArray(booking?.actions) ? booking.actions : [];
  return hasOwnRoute(booking?.booking_type_id) || isCancellationRequest(booking?.status_id) ? actions : bookingActions(actions);
}

export function isBarberDecision(booking, action) {
  return Number(booking.booking_type_id) === 5 && [11, 12].includes(Number(action.status_id));
}

export function hasOpenConflict(booking) {
  return Boolean(booking?.sync?.open_conflict || booking?.has_conflict || booking?.sync_state === 'conflict');
}

export const CONFLICT_BLOCK_REASON = 'הסטטוס שונה במקביל באתר ובאפליקציה. יש להכריע ביניהם לפני שאפשר להמשיך לטפל בקריאה.';

export function actionBlock(booking, action) {
  if (hasOpenConflict(booking)) return { disabled: true, tip: CONFLICT_BLOCK_REASON };
  if (action.enabled === false) return { disabled: true, tip: action.disabled_reason ?? undefined };
  return { disabled: false, tip: undefined };
}

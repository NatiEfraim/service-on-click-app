import { hasOwnRoute } from './routeTypes';

/** Prioritize permitted final decisions without inventing or discarding API actions. */
export function bookingActions(actions) {
  const decisions = actions.filter((action) => [3, 4].includes(action.status_id));
  if (!decisions.length) return actions;
  return [...decisions.sort((a, b) => a.status_id - b.status_id), ...actions.filter((action) => ![3, 4].includes(action.status_id))];
}

/**
 * The buttons of a booking, in the order to draw them: the approval route's final decisions first (bookingActions); a
 * route type's moves (lib/routeTypes) exactly as the server lists them - forward, then back, then the refusal.
 */
export function orderedActions(booking) {
  const actions = Array.isArray(booking?.actions) ? booking.actions : [];
  return hasOwnRoute(booking?.booking_type_id) ? actions : bookingActions(actions);
}

/** Barber answers update a row in place; the active list filter decides whether it stays. */
export function isBarberDecision(booking, action) {
  return Number(booking.booking_type_id) === 5 && [11, 12].includes(Number(action.status_id));
}

/** The status of the booking changed both here and in the mobile app, and waits for a person to settle it. */
export function hasOpenConflict(booking) {
  return Boolean(booking?.sync?.open_conflict || booking?.has_conflict || booking?.sync_state === 'conflict');
}

export const CONFLICT_BLOCK_REASON = 'הסטטוס שונה במקביל באתר ובאפליקציה. יש להכריע ביניהם לפני שאפשר להמשיך לטפל בקריאה.';

/** Whether a move button is shown disabled, and its hint: an open conflict blocks every move, else the API's own reason. */
export function actionBlock(booking, action) {
  if (hasOpenConflict(booking)) return { disabled: true, tip: CONFLICT_BLOCK_REASON };
  if (action.enabled === false) return { disabled: true, tip: action.disabled_reason ?? undefined };
  return { disabled: false, tip: undefined };
}

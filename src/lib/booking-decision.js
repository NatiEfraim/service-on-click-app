import { isCancellationRequest } from './booking-workflow';
import { DOMAIN_GROUPS, ROLE_NAME } from './labels';
import { topicBooking, topicHandlerName } from './topicTypes';

const domainName = (bookingTypeId, label) => DOMAIN_GROUPS.find((group) => group.types.includes(Number(bookingTypeId)))?.name ?? label;

function decidedBy({ stage, status_id, booking_type_id, booking_type_label }, { mine = false } = {}) {
  if (stage === 'control_officer') return mine ? `${ROLE_NAME.control_officer} שלך` : ROLE_NAME.control_officer;
  if (stage === 'infosec_approval') return ROLE_NAME.infosec_officer;
  if (stage === 'barber') return `ה${ROLE_NAME.barber}`;
  if (stage !== 'approver') return null;
  const commander = [ROLE_NAME.approver, domainName(booking_type_id, booking_type_label)].filter(Boolean).join(' ');
  return topicHandlerName(booking_type_id) ?? (mine || isCancellationRequest(status_id) ? commander : `מש"ק או ${commander}`);
}

export function decisionText(booking, options) {
  const who = decidedBy(booking, options);
  if (!who) return null;
  const waits = isCancellationRequest(booking.status_id) ? 'הביטול ממתין' : options?.sentence ? 'הקריאה ממתינה' : 'ממתין';
  return `${waits} לאישור / דחייה של ${who}`;
}

export function namedBooking(booking) {
  const named = topicBooking(booking);
  const text = named ? decisionText(named) : null;
  return text && text !== named.stage_label ? { ...named, stage_label: text } : named;
}

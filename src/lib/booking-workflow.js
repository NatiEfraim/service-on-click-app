export const CONTROL_OFFICER_TYPE_IDS = [8, 10];

const EXTERNAL_PARTY_STATUS = 19;
const EXTERNAL_PARTY_TYPE_IDS = [3, 4, 8, 10, 11, 13];
const DECISION_STATUS_IDS = [2, 14, 15, 16, 17, 18, EXTERNAL_PARTY_STATUS, 20];

export function isHoldStatus(statusId, bookingTypeId) {
  if (Number(statusId) === EXTERNAL_PARTY_STATUS) return EXTERNAL_PARTY_TYPE_IDS.includes(Number(bookingTypeId));
  return [8, 9, 10].includes(Number(statusId));
}

export function stationOf(statusId, bookingTypeId, parkedStatusId = null) {
  const id = Number(statusId);
  if (isHoldStatus(id, bookingTypeId)) return stationOf(parkedStatusId ?? 1, bookingTypeId);
  if (id === 1) return CONTROL_OFFICER_TYPE_IDS.includes(Number(bookingTypeId)) ? 'control_officer' : 'approver';
  if (DECISION_STATUS_IDS.includes(id)) return 'approver';
  return id === 3 ? 'realization' : 'closed';
}

export const CANCELLATION_REQUEST_STATUS = 20;

export const isCancellationRequest = (statusId) => Number(statusId) === CANCELLATION_REQUEST_STATUS;

export function holdMoveNote(booking) {
  return `זו השהיה בלבד. הקריאה נשארת באותו שלב: ${booking.stage_label}. הסטטוס יועבר לאפליקציה בסבב הסנכרון הבא.`;
}

export function holdDescription(statusId) {
  return ({
    8: 'נדרשת השלמת קבצים מהלקוח',
    9: 'ממתין לאישור ספק',
    10: 'ממתין למספר ספק',
    19: 'ממתין לתשובה מגורם חיצוני',
  })[statusId] ?? '';
}

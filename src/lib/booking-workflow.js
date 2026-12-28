export const EXTERNAL_PARTY_STATUS = 19;
export const CONTROL_OFFICER_TYPE_IDS = [8, 10];

export function isHoldStatus(statusId, bookingTypeId) {
  if (Number(statusId) === EXTERNAL_PARTY_STATUS) return CONTROL_OFFICER_TYPE_IDS.includes(Number(bookingTypeId));
  return [8, 9, 10].includes(Number(statusId));
}

export const CANCELLATION_REQUEST_STATUS = 20;

export const isCancellationRequest = (statusId) => Number(statusId) === CANCELLATION_REQUEST_STATUS;

export function isThirdPartyStatus(statusId) {
  return [9, 10].includes(Number(statusId));
}

export function holdMoveNote(booking, statusId) {
  if (!booking.stage?.startsWith('supplier')) return `זו השהיה בלבד. הקריאה נשארת באותו שלב: ${booking.stage_label}. הסטטוס יועבר לאפליקציה בסבב הסנכרון הבא.`;
  if (Number(statusId) === EXTERNAL_PARTY_STATUS) return 'שלב הטיפול המקורי לא ידוע, ולכן הקריאה תמתין בשלב הראשון במסלול.';
  return 'סיבת ההמתנה תשתנה; ההמתנה הקודמת נשארת באחריות מפקד התחום.';
}

export function holdDescription(statusId) {
  return ({
    8: 'נדרשת השלמת קבצים מהלקוח',
    9: 'ממתין לאישור ספק',
    10: 'ממתין למספר ספק',
    19: 'ממתין לתשובה מגורם חיצוני',
  })[statusId] ?? '';
}

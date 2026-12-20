export const MOBILE_BOOKING_TYPE_IDS = [1, 2, 3, 4, 5, 8, 10, 11, 13];

export const isMobileSyncedType = (bookingTypeId) => MOBILE_BOOKING_TYPE_IDS.includes(Number(bookingTypeId));

const MOBILE_PHONE = /^05\d{8}$/;

export function cleanPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.startsWith('972')) return `0${digits.slice(3)}`;
  if (digits.length === 9 && digits.startsWith('5')) return `0${digits}`;
  return digits;
}

export const isMobilePhone = (value) => MOBILE_PHONE.test(cleanPhone(value));

function reachesMobileApp(person) {
  if (person?.isSuperAdmin) return true;
  // A unit other than the person's own (grant.unitId) is not in the users file the app reads, unless the API sends unit_roles.
  return (person?.grants ?? []).some((grant) => grant.unitId == null && (grant.bookingTypeIds === null || grant.bookingTypeIds.some(isMobileSyncedType)));
}

export function mobileReachGap(person) {
  if (!reachesMobileApp(person)) return null;
  if (person.phone !== undefined && !isMobilePhone(person.phone)) return 'phone';
  if (!person.affiliation?.unitName) return 'unit';
  return null;
}

export const MOBILE_REACH_LABEL = 'לא מסונכרן לאפליקציה';

export const MOBILE_REACH_TIP = {
  phone: 'אין מספר נייד - התפקיד לא יגיע לאפליקציה עד שיוזן נייד (05XXXXXXXX). קו נייח אינו מספיק.',
  unit: 'אין שיוך ליחידה - התפקיד לא יגיע לאפליקציה עד שתוזן יחידה.',
};

export const MOBILE_GRANT_WARNING =
  'לאדם זה אין מספר נייד, ולכן התפקיד לא יגיע לאפליקציה. ההרשאה תישמר באתר, והאדם ייכנס לקובץ הבא מעצמו ברגע שיוזן לו נייד.';

export const MOBILE_PHONE_HINT = 'נייד (05) נדרש כדי שתפקידים בתחומי מפקדת מחנה יגיעו לאפליקציה. קו נייח תקין לשאר התחומים.';

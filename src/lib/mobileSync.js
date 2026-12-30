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
  return (person?.grants ?? []).some((grant) => grant.bookingTypeIds === null || grant.bookingTypeIds.some(isMobileSyncedType));
}

export function mobileReachGap(person) {
  if (!reachesMobileApp(person)) return null;
  if (person.personalId !== undefined && !person.personalId) return 'idNumber';
  if (person.phone !== undefined && !isMobilePhone(person.phone)) return 'phone';
  if (!person.affiliation?.unitName) return 'unit';
  return null;
}

export const MOBILE_REACH_LABEL = 'לא מסונכרן לאפליקציה';

export const MOBILE_REACH_TIP = {
  idNumber: 'אין תעודת זהות - התפקיד לא יגיע לאפליקציה עד שתוזן תעודת זהות בחלון "פרטים".',
  phone: 'אין מספר נייד - התפקיד לא יגיע לאפליקציה עד שיוזן נייד (05XXXXXXXX). קו נייח אינו מספיק.',
  unit: 'אין שיוך ליחידה - התפקיד לא יגיע לאפליקציה עד שתוזן יחידה.',
};

export function mobileGrantWarning(user) {
  const missing = [user?.personal_id ? null : 'תעודת זהות', isMobilePhone(user?.phone) ? null : 'מספר נייד'].filter(Boolean);
  if (!missing.length) return '';
  return `לאדם זה אין ${missing.join(' ואין ')}, ולכן התפקיד לא יגיע לאפליקציה. ההרשאה תישמר באתר, והאדם ייכנס לקובץ הבא מעצמו ברגע שיושלמו הפרטים.`;
}

export const MOBILE_PHONE_HINT = 'נייד (05) נדרש כדי שתפקידים בתחומי מפקדת מחנה יגיעו לאפליקציה. קו נייח תקין לשאר התחומים.';

import { fmtPhone, isPhoneKey } from '@/lib/phone';

export const isDatesReference = (reference) => reference.name.startsWith('restriction_dates_');

const REF_KEY_LABEL = {
  contact_phone: 'טלפון',
  start_time: 'משעה',
  end_time: 'עד שעה',
  stock_cars: 'רכבים',
  max: 'מקסימום',
  multiple_of: 'כפולות של',
  count_businsday: 'ספירה בימי עסקים בלבד',
  min: 'מינימום',
  cancellation_advance_days: 'ימים לפני האספקה',
  minimum_advance_days: 'ימים מראש',
  max_advance_days: 'עד כמה ימים קדימה',
  haircut_time: 'דקות',
  clean_time: 'דקות',
  drivers_amount: 'נהגים',
  bookings_limit_time: 'מספר ימים שלא ניתן להזמין מראש',
};

const NOTICE_IN_HOURS = 'advance_time_restrictions_barber_booking';

export const refKeyLabel = (key, reference) => (key === 'bookings_limit_time' && reference?.name === NOTICE_IN_HOURS ? 'שעות מראש' : REF_KEY_LABEL[key] ?? key);

export const refMax = (key) => (key === 'bookings_limit_time' ? 99 : undefined);

const TIME_VALUE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function refInputKind(key, value) {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string' && TIME_VALUE.test(value)) return 'time';
  if (key === 'contact_phone') return 'phone';
  return 'text';
}

export function draftFromValue(value) {
  return Object.fromEntries(
    Object.entries(value).map(([key, current]) => [key, typeof current === 'boolean' ? current : current === null || current === undefined ? '' : String(current)]),
  );
}

export function isDraftDirty(original, draft) {
  const base = draftFromValue(original);
  const same = (key) => base[key] === draft[key] || (isPhoneKey(key) && fmtPhone(base[key]) === fmtPhone(draft[key]));
  return !Object.keys(base).every(same);
}

export function draftProblems(original, draft) {
  const problems = {};
  for (const [key, current] of Object.entries(original)) {
    const value = draft[key];
    const kind = refInputKind(key, current);
    if (kind === 'number' && (typeof value !== 'string' || value.trim() === '' || !Number.isFinite(Number(value)))) problems[key] = 'יש להזין מספר';
    else if (kind === 'number' && Number(value) < 0) problems[key] = 'יש להזין מספר חיובי';
    else if (refMax(key) && !Number.isInteger(Number(value))) problems[key] = 'יש להזין מספר שלם';
    else if (Number(value) > refMax(key)) problems[key] = `אפשר להזין עד ${refMax(key)}`;
    else if (kind === 'time' && (typeof value !== 'string' || !TIME_VALUE.test(value))) problems[key] = 'יש להזין שעה';
    else if (kind === 'phone' && typeof value === 'string' && value.trim() !== '' && !/^[0-9]{1,10}$/.test(value)) problems[key] = 'יש להזין עד 10 ספרות בלבד';
    else if ((kind === 'text' || kind === 'phone') && (typeof value !== 'string' || value.trim() === '')) problems[key] = 'יש למלא את השדה';
  }
  return problems;
}

export function draftToValue(original, draft) {
  return Object.fromEntries(
    Object.entries(original).map(([key, current]) => {
      const kind = refInputKind(key, current);
      const value = draft[key];
      if (kind === 'boolean') return [key, value === true];
      if (kind === 'number') return [key, Number(value)];
      return [key, typeof value === 'string' ? value.trim() : value];
    }),
  );
}

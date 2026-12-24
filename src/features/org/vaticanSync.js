import { awaitsExport } from '@/components/ui/PendingExportTag';
import { BASE_UNIT_ID } from './rules';

export function syncUnitChoices(vaticanUnits, units) {
  const byVaticanId = new Map(units.filter((unit) => unit.vatican_id).map((unit) => [String(unit.vatican_id), unit]));
  return vaticanUnits
    .map((choice) => ({ ...choice, unit: byVaticanId.get(String(choice.vatican_id)) ?? null }))
    .sort((a, b) => Number(b.unit !== null) - Number(a.unit !== null));
}

export const defaultSyncChoice = (choices) =>
  choices.find((choice) => choice.unit?.id === BASE_UNIT_ID && canPullUsers(choice)) ?? choices.find(canPullUsers) ?? null;

export const UNIT_NOT_CREATED = 'היחידה עוד לא נוצרה במערכת, אי אפשר למשוך את המשתמשים שלה.';

export const UNIT_AWAITS_EXPORT = 'היחידה נוצרה וממתינה לשליחה לאפליקציה (בדרך כלל כ-15 דקות). אפשר יהיה למשוך את המשתמשים שלה אחרי שתישלח.';

/** A created unit that the mobile app has not received yet: its users wait until it is sent. */
export const unitAwaitsExport = (choice) => Boolean(choice?.unit) && awaitsExport(choice.unit.is_exported);

/** Users are pulled only for units that exist in the system and were already sent to the application. */
export const canPullUsers = (choice) => Boolean(choice?.unit) && !unitAwaitsExport(choice);

/** The org screen opens its create-unit dialog prefilled with this Vatican unit. */
export const createUnitHref = (vaticanId) => `/manage/org?newUnit=${encodeURIComponent(vaticanId)}`;

export function missingStep(choice) {
  if (!choice) return null;
  if (!choice.unit) return 'add';
  return choice.unit.booking_type_ids.length === 0 ? 'types' : null;
}

export const COUNT_LABEL = {
  created: 'נוצרו',
  updated: 'עודכנו',
  unchanged: 'ללא שינוי',
  deactivated: 'הושבתו',
  linked: 'קושרו',
  restored: 'חזרו לפעילות',
  moved: 'הועברו ליחידה כמשתמשים רגילים',
  moved_away: 'יועברו ליחידה אחרת במערכת',
  unanswered: 'ללא תשובה מ-Vatican',
  deleted: 'סומנו כלא פעילים',
  canceled_bookings: 'קריאות פתוחות בוטלו',
  kept_with_role: 'נשמרו (בעלי תפקיד)',
  in_other_unit: 'ביחידה אחרת',
  skipped: 'דולגו',
  unknown_rank: 'דרגה לא מוכרת',
  car_booking_granted: 'קיבלו הזמנת רכב',
};

const SUBJECT_LABEL = { units: 'יחידות', ranks: 'דרגות', users: 'משתמשים' };

export function syncCountDetail(kind, key, count) {
  const subject = SUBJECT_LABEL[kind] ?? 'רשומות';
  const number = Number(count);
  if (key === 'unchanged') return `${number} ${subject} נמשכו — לא בוצעו בהם שינויים.`;
  if (key === 'created') return `${number} ${subject} נוספו למערכת.`;
  if (key === 'updated') return `${number} ${subject} עודכנו.`;
  if (key === 'deleted') return `${number} ${subject} סומנו כלא פעילים - התפקידים וההרשאות שלהם הוסרו.`;
  if (key === 'canceled_bookings') return `${number} קריאות פתוחות של משתמשים לא פעילים בוטלו.`;
  if (key === 'moved') return `${number} ${subject} הועברו ליחידה מיחידה אחרת, כמשתמשים רגילים - בלי התפקידים והמחלקה הקודמים.`;
  if (key === 'deactivated') return `${number} ${subject} הושבתו.`;
  if (key === 'restored') return `${number} ${subject} חזרו לפעילות.`;
  if (key === 'skipped') return `${number} ${subject} דולגו.`;
  return `${number} ${COUNT_LABEL[key] ?? key}.`;
}

export function syncSummary(counts) {
  return Object.entries(counts ?? {})
    .filter(([, count]) => Number(count) > 0)
    .map(([key, count]) => `${COUNT_LABEL[key] ?? key} ${count}`)
    .join(' · ');
}

const HEBREW = /[֐-׿]/;
export const UNIT_NOT_SYNCABLE = 'היחידה שנבחרה אינה מקושרת ל-Vatican או אינה פעילה במערכת.';
export const VATICAN_FAILED = 'Vatican לא החזיר נתונים תקינים, לא בוצע שינוי. נסו שוב מאוחר יותר.';

const SUBJECT_OF = { units: 'היחידות', ranks: 'הדרגות' };
const RUN_MESSAGES = [
  [/^Vatican did not return the (units|ranks) \((.*)\);/, (m) => `Vatican לא החזיר את ${SUBJECT_OF[m[1]]} (${m[2]}), לא בוצע שינוי.`],
  [/^Vatican returned no (units|ranks);/, (m) => `Vatican החזיר רשימה ריקה של ${SUBJECT_OF[m[1]].slice(1)}, לא בוצע שינוי.`],
  [/^Vatican did not return the people of (.*) \((.*)\);/, (m) => `Vatican לא החזיר את אנשי ${m[1]} (${m[2]}), לא בוצע שינוי.`],
  [/^Vatican returned nobody for (.*);/, (m) => `Vatican לא החזיר אף אדם ביחידה ${m[1]}, לא בוצע שינוי.`],
  [/^Unit (\d+) is not linked to a Vatican unit/, () => 'היחידה אינה מקושרת ל-Vatican. יש למשוך קודם את היחידות.'],
  [/^The Vatican unit "(.*)" \(.*\) is not an active unit/, (m) => `היחידה ${m[1]} אינה פעילה במערכת.`],
  [/^No Vatican unit named "(.*)" in units/, (m) => `לא נמצאה ב-Vatican יחידה בשם ${m[1]}. יש למשוך קודם את היחידות.`],
  [/^The Vatican unit "(.*)" \(.*\) is not a unit of this system/, (m) => `היחידה ${m[1]} אינה יחידה במערכת. יש להוסיף אותה מרשימת Vatican.`],
];

export function syncRunMessage(message) {
  if (!message) return 'הסנכרון נכשל.';
  for (const [pattern, hebrew] of RUN_MESSAGES) {
    const match = pattern.exec(message);
    if (match) return hebrew(match);
  }
  return HEBREW.test(message) ? message : 'הסנכרון נכשל.';
}

export function syncErrorMessage(apiError) {
  if (apiError.status === 502) return VATICAN_FAILED;
  if (apiError.status === 422) {
    const validation = Object.keys(apiError.fieldErrors ?? {}).length > 0;
    return validation && HEBREW.test(apiError.message) ? apiError.message : UNIT_NOT_SYNCABLE;
  }
  return apiError.message;
}

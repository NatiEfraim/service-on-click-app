import { BASE_UNIT_ID } from './rules';

/**
 * Vatican's units for the people sync, those already in the system first. `unit` is the unit of the system each one is,
 * found by its `vatican_id`, or null while it was not added here yet.
 */
export function syncUnitChoices(vaticanUnits, units) {
  const byVaticanId = new Map(units.filter((unit) => unit.vatican_id).map((unit) => [String(unit.vatican_id), unit]));
  return vaticanUnits
    .map((choice) => ({ ...choice, unit: byVaticanId.get(String(choice.vatican_id)) ?? null }))
    .sort((a, b) => Number(b.unit !== null) - Number(a.unit !== null));
}

/** What the select starts on: the base unit, else the first one in the system. */
export const defaultSyncChoice = (choices) =>
  choices.find((choice) => choice.unit?.id === BASE_UNIT_ID) ?? choices.find((choice) => choice.unit) ?? null;

/**
 * What a Vatican unit still needs before its people can be synced: 'add' - the API syncs people into units of the system
 * only - then 'types' - a person gets the permissions of the unit's booking types once, when the sync creates them.
 */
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
  restored: 'שוחזרו',
  deleted: 'נמחקו',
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
  if (key === 'deleted') return `${number} ${subject} נמחקו.`;
  if (key === 'deactivated') return `${number} ${subject} הושבתו.`;
  if (key === 'restored') return `${number} ${subject} שוחזרו.`;
  if (key === 'skipped') return `${number} ${subject} דולגו.`;
  return `${number} ${COUNT_LABEL[key] ?? key}.`;
}

/** "נוצרו 3 · עודכנו 12": the non-zero counts of a sync, unknown keys by their own name. */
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

/** The message of a failed run: the server writes these in English. Anything else (Hebrew included) stays as it is. */
export function syncRunMessage(message) {
  if (!message) return 'הסנכרון נכשל.';
  for (const [pattern, hebrew] of RUN_MESSAGES) {
    const match = pattern.exec(message);
    if (match) return hebrew(match);
  }
  return HEBREW.test(message) ? message : 'הסנכרון נכשל.';
}

/**
 * The message for a failed sync. The client keeps only Hebrew server text, so the backend's English unit guard (422)
 * and Vatican failure (502) arrive as a generic message and are named here; a 409 or validation message is Hebrew.
 */
export function syncErrorMessage(apiError) {
  if (apiError.status === 502) return VATICAN_FAILED;
  if (apiError.status === 422) {
    const validation = Object.keys(apiError.fieldErrors ?? {}).length > 0;
    return validation && HEBREW.test(apiError.message) ? apiError.message : UNIT_NOT_SYNCABLE;
  }
  return apiError.message;
}

/** Mirrors the server's `OrgRules` (with its Hebrew texts) for unit and department names. */

export const NAME_MIN = 2;
export const NAME_MAX = 40;
export const CODE_MAX = 3;

export const CODE_ERROR = 'האות של היחידה חייבת להיות 1 עד 3 אותיות באנגלית';
export const NAME_LENGTH_ERROR = `השם חייב להכיל בין ${NAME_MIN} ל-${NAME_MAX} תווים`;
export const NAME_CHARS_ERROR = 'השם יכול להכיל אותיות, ספרות וסימנים בסיסיים בלבד';

const CODE = /^[A-Za-z]{1,3}$/;
const NAME_CHARS = /^[\p{Script=Hebrew}a-zA-Z0-9\s"'\-./]+$/u;

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function nameError(raw) {
  const name = raw.trim();
  if (name.length < NAME_MIN || name.length > NAME_MAX) return NAME_LENGTH_ERROR;
  if (!NAME_CHARS.test(name)) return NAME_CHARS_ERROR;
  return null;
}

/** The letters of a unit code as typed: English letters only, upper case, at most three. */
export function cleanCode(value) {
  return value.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, CODE_MAX);
}





/** `others`: the other units, with the name people see (an unnamed unit is shown by its letter). */
export function validateUnit(input, others) {
  const code = input.code.trim().toUpperCase();
  const errors = {};

  if (!CODE.test(code)) errors.code = CODE_ERROR;
  else if (others.some((other) => other.code.toUpperCase() === code)) errors.code = `האות ${code} כבר משויכת ליחידה אחרת`;

  const problem = nameError(input.name);
  if (problem) errors.name = problem;
  else if (others.some((other) => same(other.name, input.name))) errors.name = 'כבר קיימת יחידה בשם זה';

  return errors;
}

/** `siblings`: the names of the other departments of the unit (switched-off ones too). */
export function validateDepartment(name, siblings) {
  const problem = nameError(name);
  if (problem) return problem;
  return siblings.some((sibling) => same(sibling, name)) ? 'כבר קיימת ביחידה מחלקה בשם זה' : null;
}

/** A unit whose name is still its letter has not been given a name yet. */
export const isUnnamed = (unit) => unit.name === unit.code;

/**
 * The departments the mobile app knows (`is_shared`, the six under מפקדת מחנה): their ids are a contract with the app -
 * the same id means the same department there, in the users file, in the bookings file and in the xlsx imports - and
 * they are the only departments a רמ"ד תו"ב may belong to. The server refuses renaming one or switching it off (422),
 * so the console does not offer it. Never a list of ids here: `is_shared` comes with every department row.
 */
export const SHARED_BADGE = 'משותפת';
export const SHARED_TIP = 'מחלקה משותפת עם האפליקציה - השם והמצב קבועים';
export const SHARED_LOCKED = 'מחלקה משותפת עם האפליקציה: לא ניתן לשנות את שמה או להשבית אותה';
/** Switching off a department that still has people is refused (409); the head count says it before the attempt. */
export const HAS_USERS_LOCKED = 'יש להעביר את המשתמשים למחלקה אחרת לפני ההשבתה';
/** The set of departments is fixed on the server; a non-shared one (`is_shared: false`) is internal and never travels to the mobile app. */
export const DEPARTMENTS_HINT = 'המחלקות מוגדרות בצד השרת; מחלקה משותפת מוכרת לאפליקציה, והשאר פנימיות בלבד';

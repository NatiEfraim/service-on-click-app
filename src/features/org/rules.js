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

export function cleanCode(value) {
  return value.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, CODE_MAX);
}

export const NAME_EN_MAX = 100;
export const APPLICATION_NAME_MAX = 40;
export const APPLICATION_ID_MAX = 9999;
export const APPLICATION_ID_MAX_DIGITS = String(APPLICATION_ID_MAX).length;

export const NAME_EN_ERROR = 'השם באנגלית יכול להכיל אותיות באנגלית, ספרות, רווח והסימנים _ . - בלבד, עד 100 תווים';
export const APPLICATION_NAME_ERROR = 'השם באפליקציה יכול להכיל עד 40 תווים: אותיות, ספרות, רווח והסימנים _ - . \' " /';
export const APPLICATION_ID_ERROR = `המזהה באפליקציה חייב להיות מספר שלם בין 1 ל-${APPLICATION_ID_MAX}`;
export const APPLICATION_ID_NO_DEFAULT_HINT = `המזהה של היחידה גבוה מ-${APPLICATION_ID_MAX}, לכן יש להזין מזהה באפליקציה בין 1 ל-${APPLICATION_ID_MAX}`;

const NAME_EN = /^[A-Za-z0-9 _.\-]+$/;
const APPLICATION_NAME = /^[א-ת׳״A-Za-z0-9 _.\-'"/]+$/;
const APPLICATION_ID = /^[1-9][0-9]*$/;

export const cleanNameEn = (value) => value.replace(/[^A-Za-z0-9 _.\-]/g, '').slice(0, NAME_EN_MAX);
export const cleanApplicationName = (value) => value.replace(/[^א-ת׳״A-Za-z0-9 _.\-'"/]/g, '').slice(0, APPLICATION_NAME_MAX);
export const cleanApplicationId = (value) => value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, APPLICATION_ID_MAX_DIGITS);

const isApplicationId = (value) => APPLICATION_ID.test(String(value)) && Number(value) <= APPLICATION_ID_MAX;

export const rowIdIsDefault = (rowId) => rowId == null || isApplicationId(rowId);

export function validateApplicationFields({ nameEn = '', applicationName = '', applicationId = '', rowId = null }) {
  const errors = {};
  const en = nameEn.trim();
  if (en !== '' && (en.length > NAME_EN_MAX || !NAME_EN.test(en))) errors.name_en = NAME_EN_ERROR;
  const name = applicationName.trim();
  if (name !== '' && (name.length > APPLICATION_NAME_MAX || !APPLICATION_NAME.test(name))) errors.application_name = APPLICATION_NAME_ERROR;
  const id = String(applicationId).trim();
  if (id === '' ? !rowIdIsDefault(rowId) : !isApplicationId(id)) errors.application_id = APPLICATION_ID_ERROR;
  return errors;
}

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

export function validateDepartment(name, siblings) {
  const problem = nameError(name);
  if (problem) return problem;
  return siblings.some((sibling) => same(sibling, name)) ? 'כבר קיימת ביחידה מחלקה בשם זה' : null;
}

export const isUnnamed = (unit) => unit.name === unit.code;

export const SHARED_BADGE = 'משותפת';
export const SHARED_TIP = 'מחלקה משותפת עם האפליקציה - השם והמצב קבועים';
export const SHARED_LOCKED = 'מחלקה משותפת עם האפליקציה: לא ניתן לשנות את שמה או להשבית אותה';
export const HAS_USERS_LOCKED = 'יש להעביר את המשתמשים למחלקה אחרת לפני ההשבתה';
export const APPLICATION_SYNC_HINT = 'המזהה והשם באפליקציה נשלחים לאפליקציה בקובץ היחידות והמחלקות. שינוי כאן ייצא בסנכרון הבא.';
export const DEPARTMENT_NAME_STAYS_HINT = 'לאפליקציה נשלחים שם המחלקה והמזהה באפליקציה.';
export const DEPARTMENTS_HINT = 'כל המחלקות נשלחות לאפליקציה בקובץ היחידות והמחלקות לפי המזהה והשם שלהן באפליקציה; מחלקה מושבתת מסומנת בו כמחוקה';
export const NO_APPLICATION_NAME = 'ללא שם באפליקציה';

export const VATICAN_LINKED_HINT = 'הקישור ל-Vatican קבוע ולא ניתן לשינוי';
export const VATICAN_LINK_HINT = 'היחידה עדיין לא מקושרת ל-Vatican. אחרי הקישור לא ניתן לשנות אותו';
export const NO_VATICAN_LINK = { vatican_id: '', name: 'ללא קישור' };

export const vaticanLinkConfirm = (code, vaticanName) => ({
  title: 'לקשר את היחידה ל-Vatican?',
  body: `היחידה ${code} תקושר ליחידה ${vaticanName} ב-Vatican. אחרי השמירה לא ניתן לשנות או לבטל את הקישור.`,
  confirmLabel: 'קישור ושמירה',
  cancelLabel: 'ביטול',
});

export const APPLICATION_ID_CONFIRM = {
  title: 'לשנות את המזהה באפליקציה?',
  body: 'האפליקציה מזהה את היחידה או המחלקה לפי המספר הזה. אחרי השינוי היא תופיע באפליקציה תחת המספר החדש, וכל המשתמשים שלה יישלחו מחדש בקובץ המשתמשים הבא. הרשומה שכבר קיימת באפליקציה תחת המספר הקודם לא תימחק.',
  confirmLabel: 'שינוי המזהה',
  cancelLabel: 'ביטול',
  tone: 'danger',
};

// The effective id changes only when it differs once an empty input falls back to the row's own id.
export const applicationIdChanged = (input, start, rowId) =>
  (input.trim() || String(rowId)) !== (start.trim() || String(rowId));

export const UNIT_BASE_LOCKED = 'יחידת מפקדת המחנה היא הבסיס של המערכת ולא ניתן למחוק אותה';
export const UNIT_HAS_USERS_LOCKED = 'יש להעביר את המשתמשים ליחידה אחרת לפני המחיקה';
export const UNIT_HAS_DEPARTMENTS_LOCKED = 'יש להשבית את המחלקות הפעילות לפני מחיקת היחידה';
export const BASE_UNIT_ID = 1;

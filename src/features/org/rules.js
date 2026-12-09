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
export const CODE_NAME_MAX = 10;
export const CODE_NUM_MAX_DIGITS = 9;

export const NAME_EN_ERROR = 'השם באנגלית יכול להכיל אותיות באנגלית, ספרות, רווח והסימנים _ . - בלבד, עד 100 תווים';
export const CODE_NAME_ERROR = 'קוד השם יכול להכיל עד 10 אותיות באנגלית, ספרות, מקף וקו תחתון';
export const CODE_NUM_ERROR = 'הקוד המספרי חייב להיות מספר חיובי';

const NAME_EN = /^[A-Za-z0-9 _.\-]+$/;
const CODE_NAME = /^[A-Za-z0-9_\-]{1,10}$/;

export const cleanNameEn = (value) => value.replace(/[^A-Za-z0-9 _.\-]/g, '').slice(0, NAME_EN_MAX);
export const cleanCodeName = (value) => value.replace(/[^A-Za-z0-9_\-]/g, '').slice(0, CODE_NAME_MAX);
export const cleanCodeNum = (value) => value.replace(/\D/g, '').slice(0, CODE_NUM_MAX_DIGITS);

export function validateExportCodes({ nameEn = '', codeName = '', codeNum = '' }) {
  const errors = {};
  const en = nameEn.trim();
  if (en !== '' && (en.length > NAME_EN_MAX || !NAME_EN.test(en))) errors.name_en = NAME_EN_ERROR;
  const code = codeName.trim();
  if (code !== '' && !CODE_NAME.test(code)) errors.code_name = CODE_NAME_ERROR;
  const num = String(codeNum).trim();
  if (num !== '' && (!new RegExp(`^[0-9]{1,${CODE_NUM_MAX_DIGITS}}$`).test(num) || Number(num) < 1)) errors.code_num = CODE_NUM_ERROR;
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
export const CODE_SYNC_HINT = 'הקוד נשלח לאפליקציה בקובץ היחידות והמחלקות. שינוי כאן ייצא בסנכרון הבא.';
export const NAME_CODE_SYNC_HINT = 'שם המחלקה והקוד שלה נשלחים לאפליקציה בקובץ היחידות והמחלקות. שינוי כאן ייצא בסנכרון הבא.';
export const DEPARTMENTS_HINT = 'מחלקה משותפת מוכרת לאפליקציה; כל המחלקות נשלחות בקובץ היחידות והמחלקות, ומחלקה מושבתת מסומנת בו כמחוקה';

export const UNIT_BASE_LOCKED = 'יחידת מפקדת המחנה היא הבסיס של המערכת ולא ניתן למחוק אותה';
export const UNIT_HAS_USERS_LOCKED = 'יש להעביר את המשתמשים ליחידה אחרת לפני המחיקה';
export const UNIT_HAS_DEPARTMENTS_LOCKED = 'יש להשבית את המחלקות הפעילות לפני מחיקת היחידה';
export const BASE_UNIT_ID = 1;

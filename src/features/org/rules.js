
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
export const APPLICATION_ID_MAX_DIGITS = 9;

export const NAME_EN_ERROR = 'השם באנגלית יכול להכיל אותיות באנגלית, ספרות, רווח והסימנים _ . - בלבד, עד 100 תווים';
export const APPLICATION_NAME_ERROR = 'השם באפליקציה יכול להכיל עד 40 תווים: אותיות, ספרות, רווח והסימנים _ - . \' " /';
export const APPLICATION_ID_ERROR = 'המזהה באפליקציה חייב להיות מספר חיובי';

// Application confirmation and synchronization messages
export const APPLICATION_ID_CONFIRM = {
  title: 'שינוי המזהה באפליקציה',
  body: 'שינוי המזהה באפליקציה עשוי להשפיע על שיוך היחידה או המחלקה בסנכרון. האם להמשיך?',
  confirmLabel: 'שמירת השינוי',
  cancelLabel: 'ביטול',
};

export const APPLICATION_SYNC_HINT =
  'שינויים בשם ובמזהה באפליקציה יועברו בסנכרון הבא.';

export const DEPARTMENT_NAME_STAYS_HINT =
  'שינוי השם באפליקציה אינו משנה את שם המחלקה במערכת.';

export const NO_APPLICATION_NAME = 'ללא שם באפליקציה';

const NAME_EN = /^[A-Za-z0-9 _.\-]+$/;

// The server's rule, character for character:
// Hebrew letters and ׳ ״, English letters, digits, space, _ - . ' " /
const APPLICATION_NAME = /^[א-ת׳״A-Za-z0-9 _.\-'"/]+$/;

export const cleanNameEn = (value) =>
  value.replace(/[^A-Za-z0-9 _.\-]/g, '').slice(0, NAME_EN_MAX);

export const cleanApplicationName = (value) =>
  value.replace(/[^א-ת׳״A-Za-z0-9 _.\-'"/]/g, '').slice(0, APPLICATION_NAME_MAX);

export const cleanApplicationId = (value) =>
  value.replace(/\D/g, '').slice(0, APPLICATION_ID_MAX_DIGITS);

// Checks whether the effective application ID has changed.
// An empty application ID defaults to the department's own ID.
export function applicationIdChanged(currentId, previousId, rowId) {
  const normalize = (value) => {
    const id = String(value ?? '').trim();
    return Number(id === '' ? rowId : id);
  };

  return normalize(currentId) !== normalize(previousId);
}

export function validateApplicationFields({
  nameEn = '',
  applicationName = '',
  applicationId = '',
}) {
  const errors = {};

  const en = nameEn.trim();

  if (en !== '' && (en.length > NAME_EN_MAX || !NAME_EN.test(en))) {
    errors.name_en = NAME_EN_ERROR;
  }

  const name = applicationName.trim();

  if (
    name !== '' &&
    (name.length > APPLICATION_NAME_MAX || !APPLICATION_NAME.test(name))
  ) {
    errors.application_name = APPLICATION_NAME_ERROR;
  }

  const id = String(applicationId).trim();

  if (
    id !== '' &&
    (
      !new RegExp(`^[0-9]{1,${APPLICATION_ID_MAX_DIGITS}}$`).test(id) ||
      Number(id) < 1
    )
  ) {
    errors.application_id = APPLICATION_ID_ERROR;
  }

  return errors;
}

export function validateUnit(input, others) {
  const code = input.code.trim().toUpperCase();
  const errors = {};

  if (!CODE.test(code)) {
    errors.code = CODE_ERROR;
  } else if (others.some((other) => other.code.toUpperCase() === code)) {
    errors.code = `האות ${code} כבר משויכת ליחידה אחרת`;
  }

  const problem = nameError(input.name);

  if (problem) {
    errors.name = problem;
  } else if (others.some((other) => same(other.name, input.name))) {
    errors.name = 'כבר קיימת יחידה בשם זה';
  }

  return errors;
}

export function validateDepartment(name, siblings) {
  const problem = nameError(name);

  if (problem) return problem;

  return siblings.some((sibling) => same(sibling, name))
    ? 'כבר קיימת ביחידה מחלקה בשם זה'
    : null;
}

export const isUnnamed = (unit) => unit.name === unit.code;

export const SHARED_BADGE = 'משותפת';
export const SHARED_TIP = 'מחלקה משותפת עם האפליקציה - השם והמצב קבועים';
export const SHARED_LOCKED = 'מחלקה משותפת עם האפליקציה: לא ניתן לשנות את שמה או להשבית אותה';
export const HAS_USERS_LOCKED = 'יש להעביר את המשתמשים למחלקה אחרת לפני ההשבתה';

export const CODE_SYNC_HINT = 'הקוד נשלח לאפליקציה בקובץ היחידות והמחלקות. שינוי כאן ייצא בסנכרון הבא.';
export const NAME_CODE_SYNC_HINT = 'שם המחלקה והקוד שלה נשלחים לאפליקציה בקובץ היחידות והמחלקות. שינוי כאן ייצא בסנכרון הבא.';
export const DEPARTMENTS_HINT = 'מחלקה משותפת מוכרת לאפליקציה; כל המחלקות הפעילות נשלחות בקובץ היחידות והמחלקות';

export const UNIT_BASE_LOCKED = 'יחידת מפקדת המחנה היא הבסיס של המערכת ולא ניתן למחוק אותה';
export const UNIT_HAS_USERS_LOCKED = 'יש להעביר את המשתמשים ליחידה אחרת לפני המחיקה';
export const UNIT_HAS_DEPARTMENTS_LOCKED = 'יש להשבית את המחלקות הפעילות לפני מחיקת היחידה';

export const BASE_UNIT_ID = 1;

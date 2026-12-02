export const FIELD_NAME_MIN = 2;
export const FIELD_NAME_MAX = 50;
export const OPTION_NAME_MAX = 50;
export const OPTIONS_MAX = 100;

const FIELD_NAME_PATTERN = /^[\p{Script=Hebrew}a-zA-Z0-9\s"'\-(),./]+$/u;
const OPTION_NAME_PATTERN = /^[a-zA-Z0-9א-ת\s"',.\-()]+$/u;

export const nameKey = (name) => name.trim().toLocaleLowerCase('he');

export function fieldNameError(name, others) {
  const text = name.trim();
  if (text.length < FIELD_NAME_MIN || text.length > FIELD_NAME_MAX) return `שם השדה חייב להכיל בין ${FIELD_NAME_MIN} ל-${FIELD_NAME_MAX} תווים`;
  if (!FIELD_NAME_PATTERN.test(text)) return 'שם השדה יכול להכיל אותיות, ספרות וסימני פיסוק בסיסיים בלבד';
  if (others.some((other) => nameKey(other.field_display_name) === nameKey(text))) return 'כבר קיים שדה בשם זה בטופס';
  return null;
}

export function parseOptionLines(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function optionNameError(name, siblings) {
  const text = name.trim();
  if (!text) return 'יש להזין שם לאפשרות';
  if (text.length > OPTION_NAME_MAX) return `שם אפשרות יכול להכיל עד ${OPTION_NAME_MAX} תווים`;
  if (!OPTION_NAME_PATTERN.test(text)) return 'שם אפשרות יכול להכיל אותיות, ספרות ורווחים וסימנים בסיסיים בלבד (בלי לוכסן)';
  if (siblings.some((sibling) => nameKey(sibling) === nameKey(text))) return 'כבר קיימת אפשרות בשם זה';
  return null;
}

const OPTION_CODE_PATTERN = /^[a-zA-Z0-9_-]{1,50}$/;

export function optionCodeError(code, required = false) {
  const text = String(code ?? '').trim();
  if (!text) return required ? 'יש להגדיר קוד לאפשרות בשדה זה' : null;
  if (!OPTION_CODE_PATTERN.test(text)) return 'קוד האפשרות יכול להכיל אותיות באנגלית, ספרות, קו תחתון ומקף בלבד (עד 50 תווים)';
  return null;
}

export function newOptionsError(options) {
  if (options.length === 0) return 'שדה בחירה חייב לכלול לפחות אפשרות אחת';
  if (options.length > OPTIONS_MAX) return `אפשר להזין עד ${OPTIONS_MAX} אפשרויות`;
  if (new Set(options.map(nameKey)).size !== options.length) return 'קיימות אפשרויות כפולות';
  for (const option of options) {
    if (option.length > OPTION_NAME_MAX || !OPTION_NAME_PATTERN.test(option)) {
      return `שם אפשרות אינו תקין: "${option}" (עד ${OPTION_NAME_MAX} תווים, אותיות, ספרות וסימנים בסיסיים)`;
    }
  }
  return null;
}

const FALLBACK_TYPE_NAME = {
  12: 'סיסמה',
  15: 'שדה מוסתר',
  16: 'צבע',
  17: 'טווח',
  18: 'חודש',
  19: 'שבוע',
  22: 'מספר עם כוכבית',
};

export function fieldTypeName(fieldTypeId, fieldTypes) {
  return fieldTypes.find((type) => type.id === fieldTypeId)?.display_name ?? FALLBACK_TYPE_NAME[fieldTypeId] ?? `סוג ${fieldTypeId}`;
}

export function retypeChoices(fieldTypes, current) {
  return fieldTypes.filter((type) => !current || type.has_options === current.has_options);
}

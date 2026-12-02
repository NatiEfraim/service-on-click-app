export const FIELD_NAME_MIN = 2;
export const FIELD_NAME_MAX = 50;
export const OPTION_NAME_MAX = 50;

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

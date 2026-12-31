import { PERSONAL_NUMBER_PATTERN } from '@/lib/patterns';

export const FULL_NAME_MAX = 30;
export const PERSONAL_NUMBER_MAX = 8;
export const ID_NUMBER_LENGTH = 9;
export const ID_NUMBER_HINT = 'נדרשת כדי שתפקידים בתחומי מפקדת מחנה יגיעו לאפליקציה. 9 ספרות, כולל אפס בהתחלה.';
export const ID_NUMBER_LOCKED_HINT = 'תעודת הזהות כבר קיימת ולא ניתן לשנות אותה.';

export const returnsToWork = (name) =>
  `המספר האישי לא נמצא ב־Vatican, והוא שייך למשתמש לא פעיל: ${name}. השמירה תחזיר אותו לפעילות כמשתמש רגיל, בלי התפקידים הקודמים. את הפרטים השמורים אפשר לעדכן כאן.`;
const PHONE_LENGTH = 10;

const NAME_CHARS = /^[א-ת'\-\s]+$/u;
const PHONE = /^(?:05\d|07[2-9]|0[23489])-?\d{7}$/;

export function phoneError(value) {
  const phone = value.trim();
  return phone && !PHONE.test(phone) ? 'מספר טלפון אינו תקין (נייד 05, קו 02/03/04/08/09 או 07)' : '';
}

function hasRightCheckDigit(id) {
  const sum = [...id].reduce((total, char, index) => {
    const digit = Number(char) * (index % 2 === 0 ? 1 : 2);
    return total + (digit > 9 ? digit - 9 : digit);
  }, 0);
  return Number(id) > 0 && sum % 10 === 0;
}

export function idNumberError(value) {
  if (!value) return '';
  if (!/^\d{9}$/.test(value)) return 'תעודת זהות חייבת להכיל 9 ספרות, כולל אפס בהתחלה';
  return hasRightCheckDigit(value) ? '' : 'מספר תעודת הזהות אינו תקין, יש לבדוק את הספרות';
}

function fullNameError(value) {
  const name = value.trim();
  if (!name || name.length > FULL_NAME_MAX) return `שם מלא הוא שדה חובה ואינו יכול לעלות על ${FULL_NAME_MAX} תווים`;
  return NAME_CHARS.test(name) ? '' : 'שם מלא יכול להכיל אותיות בעברית בלבד';
}

export function validateNewUser(input, fromVatican = {}) {
  const errors = {};

  const badName = fromVatican.name ? '' : fullNameError(input.fullName);
  if (badName) errors.fullName = badName;

  if (!PERSONAL_NUMBER_PATTERN.test(input.personalNumber.trim())) errors.personalNumber = 'מספר אישי אינו תקין';

  const badIdNumber = idNumberError(input.idNumber);
  if (badIdNumber) errors.idNumber = badIdNumber;

  const badPhone = fromVatican.phone ? '' : phoneError(input.phone);
  if (badPhone) errors.phone = badPhone;

  return errors;
}

export function digitsOnly(value, max) {
  return value.replace(/\D/g, '').slice(0, max);
}

export function toNewUserBody(input, choice) {
  const phone = digitsOnly(input.phone, PHONE_LENGTH);
  return {
    personal_number: input.personalNumber.trim(),
    ...(input.idNumber ? { personal_id: input.idNumber } : {}),
    full_name: input.fullName.trim(),
    phone: phone || null,
    ...(choice.unitId !== undefined ? { unit_id: choice.unitId } : {}),
    department_id: choice.departmentId,
  };
}

export function fieldOfServerError(key) {
  switch (key) {
    case 'full_name':
      return 'fullName';
    case 'personal_number':
      return 'personalNumber';
    case 'personal_id':
      return 'idNumber';
    case 'phone':
      return 'phone';
    case 'unit_id':
      return 'unitId';
    case 'department_id':
      return 'departmentId';
    default:
      return null;
  }
}

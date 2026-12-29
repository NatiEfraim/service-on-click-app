import { PERSONAL_NUMBER_PATTERN } from '@/lib/patterns';

export const FULL_NAME_MAX = 30;
export const PERSONAL_NUMBER_MAX = 8;
export const PHONE_LENGTH = 10;

const NAME_CHARS = /^[א-ת'\-\s]+$/u;
const PHONE = /^(?:05\d|07[2-9]|0[23489])-?\d{7}$/;

export function phoneError(value) {
  const phone = value.trim();
  return phone && !PHONE.test(phone) ? 'מספר טלפון אינו תקין (נייד 05, קו 02/03/04/08/09 או 07)' : '';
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

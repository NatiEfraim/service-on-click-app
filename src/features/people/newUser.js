import { PERSONAL_NUMBER_PATTERN } from '@/lib/patterns';

export const FULL_NAME_MAX = 30;
export const PERSONAL_NUMBER_MAX = 8;
export const PHONE_LENGTH = 10;

const NAME_CHARS = /^[א-ת'\-\s]+$/u;
const PHONE = /^(?:05\d|07[2-9]|0[23489])-?\d{7}$/;

/** The phone rule of the API (PhoneNumber::RULE): empty is fine. */
export function phoneError(value) {
  const phone = value.trim();
  return phone && !PHONE.test(phone) ? 'מספר טלפון אינו תקין (נייד 05, קו 02/03/04/08/09 או 07)' : '';
}

export function validateNewUser(input) {
  const errors = {};

  const name = input.fullName.trim();
  if (!name || name.length > FULL_NAME_MAX) errors.fullName = `שם מלא הוא שדה חובה ואינו יכול לעלות על ${FULL_NAME_MAX} תווים`;
  else if (!NAME_CHARS.test(name)) errors.fullName = 'שם מלא יכול להכיל אותיות בעברית בלבד';

  if (!PERSONAL_NUMBER_PATTERN.test(input.personalNumber.trim())) errors.personalNumber = 'מספר אישי אינו תקין';

  const badPhone = phoneError(input.phone);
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
    case 'department_id':
      return 'departmentId';
    default:
      return null;
  }
}

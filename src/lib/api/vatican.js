import { ApiError } from './client';
import { PERSONAL_NUMBER_PATTERN } from '@/lib/patterns';

export function splitName(fullName) {
  const name = (fullName ?? '').trim();
  const space = name.indexOf(' ');
  return space > 0
    ? { first_name: name.slice(0, space), surname: name.slice(space + 1).trim() }
    : { first_name: name, surname: '' };
}

export function validateVaticanPerson(data, personalNumber) {
  if (!data || Array.isArray(data) || typeof data !== 'object'
    || typeof data.personal_number !== 'string' || !PERSONAL_NUMBER_PATTERN.test(data.personal_number)
    || data.personal_number !== personalNumber
    || !('full_name' in data) || (data.full_name !== null && typeof data.full_name !== 'string')
    || !('personal_id' in data) || (data.personal_id !== null && typeof data.personal_id !== 'string')) {
    throw new ApiError(502, 'שירות החיפוש לא החזיר פרטי משתמש תקינים. נסו שוב או פנו למנהל המערכת.');
  }

  const result = { ...data, full_name: data.full_name?.trim() || null };

  if (result.full_name && !result.first_name && !result.surname) Object.assign(result, splitName(result.full_name));

  return result;
}

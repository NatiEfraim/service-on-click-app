import { splitName } from '@/lib/api/vatican';

export function savedDetails(user) {
  if (!user) return {};
  const { first_name: firstName, surname } = splitName(user.name);
  return { firstName, surname, phone: user.phone, rankId: user.rank_id };
}

export function userDetails(person, draft) {
  const result = {};
  for (const [field, key] of [['firstName', 'first_name'], ['surname', 'surname'], ['idNumber', 'personal_id'], ['phone', 'phone']]) {
    const value = typeof person?.[key] === 'string' ? person[key].trim() : '';
    result[field] = value || draft[field] || '';
    result[field + 'Locked'] = Boolean(value);
  }
  result.fullName = [result.firstName.trim(), result.surname.trim()].filter(Boolean).join(' ');
  return result;
}

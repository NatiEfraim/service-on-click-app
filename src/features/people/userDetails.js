import { splitName } from '@/lib/api/vatican';

export function savedDetails(user) {
  if (!user) return {};
  const { first_name: firstName, surname } = splitName(user.name);
  return { firstName, surname, phone: user.phone, rankId: user.rank_id };
}

const filled = (value) => String(value ?? '').trim() !== '';

export function vaticanFields(user) {
  const known = !user?.is_added_by_hand && filled(user?.personal_number);
  const given = (value) => known && filled(value);
  return {
    personalNumber: given(user?.personal_number),
    idNumber: given(user?.personal_id),
    name: given(user?.name),
    phone: given(user?.phone),
    rank: Boolean(user?.is_rank_from_vatican),
    unit: Boolean(user?.is_unit_from_vatican),
  };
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

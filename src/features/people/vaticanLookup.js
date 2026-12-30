import { peopleApi } from '@/lib/api/endpoints';
import { PERSONAL_NUMBER_PATTERN } from '@/lib/patterns';

export async function findByNumber(personalNumber, signal) {
  try {
    return { person: await peopleApi.lookupVatican(personalNumber, signal), inactive: null };
  } catch (error) {
    if (error.status !== 404) throw error;
    const users = (await peopleApi.users(personalNumber, 1, signal, { inactive: true })) ?? [];
    return { person: null, inactive: users.find((user) => user.personal_number === personalNumber) ?? null };
  }
}

export function lookupState(number, settledNumber, query) {
  const settled = PERSONAL_NUMBER_PATTERN.test(number) && number === settledNumber && !query.isFetching && query.isSuccess;
  const { person = null, inactive = null } = settled ? query.data : {};
  return { person, inactive, ready: settled };
}

import { AxiosError } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';
import { peopleApi } from '@/lib/api/endpoints';
import { findByNumber, lookupState } from './vaticanLookup';

const number = '01234567';
const person = { personal_number: number, full_name: 'ישראל ישראלי' };
const found = { isSuccess: true, data: { person, inactive: null } };
const unknown = { isSuccess: true, data: { person: null, inactive: null } };

afterEach(() => vi.restoreAllMocks());

it('keeps details locked before a valid number has completed lookup', () => {
  expect(lookupState('', '', {}).ready).toBe(false);
  expect(lookupState('123456', '123456', unknown).ready).toBe(false);
  expect(lookupState(number, number, { isFetching: true }).ready).toBe(false);
});
it('gives the person that Vatican knows', () => {
  expect(lookupState(number, number, found)).toEqual({ person, inactive: null, ready: true });
});
it('unlocks manual entry once it is sure that Vatican does not know the number', () => {
  expect(lookupState(number, number, unknown)).toEqual({ person: null, inactive: null, ready: true });
});
it('keeps details locked while the lookup has failed', () => {
  expect(lookupState(number, number, { isSuccess: false, isError: true, error: { status: 503 } })).toEqual({ person: null, inactive: null, ready: false });
});
it('ignores a previous number result while the edited number settles', () => {
  expect(lookupState('1234567', number, found)).toMatchObject({ person: null, ready: false });
  expect(lookupState('1234567', number, unknown).ready).toBe(false);
});
it('locks details during a new request even if a prior result is cached', () => {
  expect(lookupState(number, number, { ...unknown, isFetching: true }).ready).toBe(false);
});

const refusal = (status) => Object.assign(new AxiosError('failure'), { status });

it('does not look for an inactive user when Vatican knows the person', async () => {
  vi.spyOn(peopleApi, 'lookupVatican').mockResolvedValue(person);
  const users = vi.spyOn(peopleApi, 'users');
  expect(await findByNumber(number)).toEqual({ person, inactive: null });
  expect(users).not.toHaveBeenCalled();
});
it('finds the inactive user who has exactly this number, when Vatican does not know it', async () => {
  vi.spyOn(peopleApi, 'lookupVatican').mockRejectedValue(refusal(404));
  const users = vi.spyOn(peopleApi, 'users').mockResolvedValue([{ personal_number: '1234567' }, { personal_number: number, name: 'דנה כהן' }]);
  expect(await findByNumber(number)).toEqual({ person: null, inactive: { personal_number: number, name: 'דנה כהן' } });
  expect(users).toHaveBeenCalledWith(number, 1, undefined, { inactive: true });

  users.mockResolvedValue([{ personal_number: '1234567' }]);
  expect(await findByNumber(number)).toEqual({ person: null, inactive: null });
});
it.each([0, 400, 401, 403, 500, 503])('never takes the failure %s for a person who does not exist', async (status) => {
  vi.spyOn(peopleApi, 'lookupVatican').mockRejectedValue(refusal(status));
  const users = vi.spyOn(peopleApi, 'users');
  await expect(findByNumber(number)).rejects.toMatchObject({ status });
  expect(users).not.toHaveBeenCalled();
});
it('fails when the search for an inactive user fails, so that nobody types over a saved person', async () => {
  vi.spyOn(peopleApi, 'lookupVatican').mockRejectedValue(refusal(404));
  vi.spyOn(peopleApi, 'users').mockRejectedValue(refusal(500));
  await expect(findByNumber(number)).rejects.toMatchObject({ status: 500 });
});

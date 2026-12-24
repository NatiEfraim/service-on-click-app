import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';
import { PAGE_SIZE } from './people';
import { findPerson } from './queries';

const page = (count, uuid = null) => Array.from({ length: count }, (_, i) => ({ uuid: i === 0 && uuid ? uuid : `other-${Math.random()}` }));

describe('findPerson (the permissions dialog finds the person it opened for)', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('finds a person with no personal number and no ID number by scanning the list for their uuid', async () => {
    const users = vi.spyOn(peopleApi, 'users')
      .mockResolvedValueOnce(page(PAGE_SIZE))
      .mockResolvedValueOnce(page(PAGE_SIZE))
      .mockResolvedValueOnce(page(5, 'target'));
    const found = await findPerson({ uuid: 'target', personalNumber: null, personalId: null });
    expect(found?.uuid).toBe('target');
    expect(users).toHaveBeenCalledTimes(3);
    expect(users.mock.calls.every(([identifier]) => identifier === '')).toBe(true);
  });

  it('still searches by the personal number when there is one', async () => {
    const users = vi.spyOn(peopleApi, 'users').mockResolvedValueOnce(page(1, 'target'));
    const found = await findPerson({ uuid: 'target', personalNumber: '7000105' });
    expect(found?.uuid).toBe('target');
    expect(users).toHaveBeenCalledWith('7000105', 1, undefined, { inactive: false });
  });

  it('looks for an inactive person in the inactive list, where a person already sent to the app still is', async () => {
    const users = vi.spyOn(peopleApi, 'users').mockResolvedValueOnce(page(1, 'target'));
    const found = await findPerson({ uuid: 'target', personalNumber: '7000105', isDeleted: true });
    expect(found?.uuid).toBe('target');
    expect(users).toHaveBeenCalledWith('7000105', 1, undefined, { inactive: true });
  });

  it('answers null when the person is not in the list', async () => {
    vi.spyOn(peopleApi, 'users').mockResolvedValueOnce(page(3));
    expect(await findPerson({ uuid: 'gone', personalNumber: null, personalId: null })).toBeNull();
  });
});

describe('usersPage (the "all users" and "inactive" tabs)', () => {
  it('sends the filters together with the page and the inactive flag', async () => {
    const get = vi.spyOn(http, 'get').mockResolvedValue({ data: { data: [], meta: { total: 0 } } });
    await peopleApi.usersPage('', 2, undefined, { inactive: true, filters: { roles: 'admin', unit_id: 3 } });
    expect(get.mock.calls[0][1].params).toMatchObject({ page: 2, inactive: 1, roles: 'admin', unit_id: 3 });
    get.mockRestore();
  });
});

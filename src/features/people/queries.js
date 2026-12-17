'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

import { useSession } from '@/providers/SessionProvider';
import { attachCommanderGrants, loadAllPages, mergeRoleHolders, PAGE_SIZE, personFromUser } from './people';

/** query: the search words; filters: the server's params (see peopleParams) - both cut by the server. */
export function useRoleHolders(enabled, query = '', filters = {}) {
  const { me } = useSession();
  const withAdmins = me.is_super_admin;

  return useQuery({
    queryKey: [...keys.roleHolders, withAdmins, query, filters],
    enabled,
    placeholderData: (previous) => previous,
    queryFn: async ({ signal }) => {
      const [approvers, admins] = await Promise.all([
        loadAllPages((page) => peopleApi.approvers(query, signal, page, filters)),
        withAdmins ? loadAllPages((page) => peopleApi.admins(query, signal, page, filters)) : Promise.resolve([]),
      ]);
      return attachCommanderGrants(mergeRoleHolders(approvers, admins), (row) => findPerson({ uuid: row.uuid, personalNumber: row.personalNumber, personalId: row.personalId }, signal));
    },
  });
}

const toRows = (users) => users.map(personFromUser);

export function usePeopleInfinite(identifier, enabled, filters = {}) {
  return useInfiniteQuery({
    queryKey: keys.users({ identifier, filters }, 'infinite'),
    enabled,
    queryFn: async ({ pageParam, signal }) => (await peopleApi.users(identifier, pageParam, signal, filters)) ?? [],
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.length >= PAGE_SIZE ? pages.length + 1 : undefined),
    placeholderData: (previous) => previous,
    select: (data) => toRows(data.pages.flat()),
  });
}

export async function findPerson(target, signal) {
  const identifier = target.personalNumber ?? target.personalId;
  const pages = identifier ? 3 : MAX_SCAN_PAGES;
  for (let page = 1; page <= pages; page++) {
    const rows = (await peopleApi.users(identifier ?? '', page, signal)) ?? [];
    const found = rows.find((row) => row.uuid === target.uuid);
    if (found) return found;
    if (rows.length < PAGE_SIZE) return null;
  }
  return null;
}

const MAX_SCAN_PAGES = 25;

export function usePerson(target) {
  return useQuery({
    queryKey: keys.person(target.uuid),
    queryFn: ({ signal }) => findPerson(target, signal),
    staleTime: 0,
    gcTime: 0,
  });
}

export function invalidatePeople(client) {
  return Promise.all([
    client.invalidateQueries({ queryKey: keys.usersAll, predicate: (query) => query.queryKey[1] !== 'person' }),
    client.invalidateQueries({ queryKey: keys.approversAll }),
    client.invalidateQueries({ queryKey: keys.permissionsAll, refetchType: 'none' }),
  ]);
}

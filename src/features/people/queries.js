'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

import { useSession } from '@/providers/SessionProvider';
import { attachCommanderGrants, loadAllPages, mergeRoleHolders, PAGE_SIZE, personFromUser } from './people';

const EVERY_PAGE = { maxPages: 100 };

export function useRoleHolders(enabled) {
  const { me } = useSession();
  const withAdmins = me.is_super_admin;

  return useQuery({
    queryKey: [...keys.roleHolders, withAdmins],
    enabled,
    queryFn: async ({ signal }) => {
      const [approvers, admins] = await Promise.all([
        loadAllPages((page) => peopleApi.approvers('', signal, page), EVERY_PAGE),
        withAdmins ? loadAllPages((page) => peopleApi.admins('', signal, page), EVERY_PAGE) : Promise.resolve([]),
      ]);
      return attachCommanderGrants(mergeRoleHolders(approvers, admins), (row) => findPerson({ uuid: row.uuid, personalNumber: row.personalNumber, personalId: row.personalId }, signal));
    },
  });
}

const rowsOf = (page) => page?.data ?? [];

export function usePeopleInfinite(identifier, enabled, { inactive = false } = {}) {
  return useInfiniteQuery({
    queryKey: keys.users(identifier, inactive ? 'inactive' : 'infinite'),
    enabled,
    queryFn: ({ pageParam, signal }) => peopleApi.usersPage(identifier, pageParam, signal, { inactive }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (rowsOf(last).length >= PAGE_SIZE ? pages.length + 1 : undefined),
    placeholderData: (previous) => previous,
    select: (data) => ({ rows: data.pages.flatMap(rowsOf).map(personFromUser), total: data.pages.at(-1)?.meta?.total ?? null }),
  });
}

export async function findPerson(target, signal) {
  const identifier = target.personalNumber ?? target.personalId;
  const pages = identifier ? 3 : MAX_SCAN_PAGES;
  for (let page = 1; page <= pages; page++) {
    const rows = (await peopleApi.users(identifier ?? '', page, signal, { inactive: target.isDeleted === true })) ?? [];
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

export function invalidatePeople(client, isMe = false) {
  return Promise.all([
    client.invalidateQueries({ queryKey: keys.usersAll, predicate: (query) => query.queryKey[1] !== 'person' }),
    client.invalidateQueries({ queryKey: keys.approversAll }),
    client.invalidateQueries({ queryKey: keys.permissionsAll, refetchType: 'none' }),
    isMe ? client.invalidateQueries({ queryKey: keys.me }) : null,
  ]);
}

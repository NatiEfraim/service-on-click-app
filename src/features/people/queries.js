'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

import { useSession } from '@/providers/SessionProvider';
import { attachCommanderGrants, loadAllPages, mergeRoleHolders, PAGE_SIZE, personFromUser } from './people';

/** All role holders merged into one list; few enough to load whole and search in memory. */
export function useRoleHolders(enabled) {
  const { me } = useSession();
  const withAdmins = me.is_super_admin;

  return useQuery({
    queryKey: [...keys.roleHolders, withAdmins],
    enabled,
    queryFn: async ({ signal }) => {
      const [approvers, admins] = await Promise.all([
        loadAllPages((page) => peopleApi.approvers('', signal, page)),
        withAdmins ? loadAllPages((page) => peopleApi.admins('', signal, page)) : Promise.resolve([]),
      ]);
      // the commanders' list does not say which command each holds (a camp's, the service desk's): their records do
      return attachCommanderGrants(mergeRoleHolders(approvers, admins), (row) => findPerson({ uuid: row.uuid, personalNumber: row.personalNumber, personalId: row.personalId }, signal));
    },
  });
}

const toRows = (users) => users.map(personFromUser);

/**
 * `GET /users` (optionally narrowed by prefix) for infinite scrolling, 20 at a time.
 * No total from the server: a full page means more may exist, a short one is the end.
 */
export function usePeopleInfinite(identifier, enabled) {
  return useInfiniteQuery({
    queryKey: keys.users(identifier, 'infinite'),
    enabled,
    queryFn: async ({ pageParam, signal }) => (await peopleApi.users(identifier, pageParam, signal)) ?? [],
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.length >= PAGE_SIZE ? pages.length + 1 : undefined),
    placeholderData: (previous) => previous,
    select: (data) => toRows(data.pages.flat()),
  });
}



/** Full record of one person. No "user by id" endpoint, so it searches by number and picks the match by `uuid`. */
export async function findPerson(target, signal) {
  const identifier = target.personalNumber ?? target.personalId;
  // numbers match by prefix, so longer numbers may also match; a person with neither (only an ID number the list row does
  // not carry) is looked for through the whole list, page by page, by their uuid
  const pages = identifier ? 3 : MAX_SCAN_PAGES;
  for (let page = 1; page <= pages; page++) {
    const rows = (await peopleApi.users(identifier ?? '', page, signal)) ?? [];
    const found = rows.find((row) => row.uuid === target.uuid);
    if (found) return found;
    if (rows.length < PAGE_SIZE) return null;
  }
  return null;
}

/** How far the uuid scan goes for a person with no number to search by (the list is already the caller's unit). */
const MAX_SCAN_PAGES = 25;

/** Read fresh on every dialog open; nothing is cached after close (`gcTime: 0`). */
export function usePerson(target) {
  return useQuery({
    queryKey: keys.person(target.uuid),
    queryFn: ({ signal }) => findPerson(target, signal),
    staleTime: 0,
    gcTime: 0,
  });
}

/** Refetch the people lists and the requests screen's handlers filter; dialogs re-read the record on open. */
export function invalidatePeople(client) {
  return Promise.all([
    client.invalidateQueries({ queryKey: keys.usersAll, predicate: (query) => query.queryKey[1] !== 'person' }),
    client.invalidateQueries({ queryKey: keys.approversAll }),
    client.invalidateQueries({ queryKey: keys.permissionsAll, refetchType: 'none' }),
  ]);
}

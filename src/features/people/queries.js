'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

import { useSession } from '@/providers/SessionProvider';
import { attachCommanderGrants, HOLDER_BATCH_PAGES, loadAllPages, mergeHolderBatches, mergeRoleHolders, PAGE_SIZE, personFromUser } from './people';

/**
 * The role holders, 200 at a time (HOLDER_BATCH_PAGES server pages): the next batch loads when the list is scrolled
 * near its end. The commanders are few and come whole with the first batch. query: the search words; filters: the
 * server's params (see peopleParams) - both cut by the server.
 */
export function useRoleHolders(enabled, query = '', filters = {}) {
  const { me } = useSession();
  const withAdmins = me.is_super_admin;

  return useInfiniteQuery({
    queryKey: [...keys.roleHolders, withAdmins, query, filters, 'batches'],
    enabled,
    placeholderData: (previous) => previous,
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const first = pageParam * HOLDER_BATCH_PAGES;
      const approversOf = loadAllPages((page) => peopleApi.approvers(query, signal, first + page, filters), { maxPages: HOLDER_BATCH_PAGES });
      if (pageParam > 0) return { approvers: await approversOf };
      const [approvers, admins] = await Promise.all([
        approversOf,
        withAdmins ? loadAllPages((page) => peopleApi.admins(query, signal, page, filters)) : Promise.resolve([]),
      ]);
      const commanders = mergeRoleHolders([], admins);
      const attached = await attachCommanderGrants(commanders, (row) => findPerson({ uuid: row.uuid, personalNumber: row.personalNumber, personalId: row.personalId }, signal));
      const exact = attached.filter((row, index) => row !== commanders[index]).map((row) => [row.uuid, { grants: row.grants, phone: row.phone }]);
      return { approvers, admins, exact };
    },
    getNextPageParam: (last, pages) => (last.approvers.length >= HOLDER_BATCH_PAGES * PAGE_SIZE ? pages.length : undefined),
    select: (data) => mergeHolderBatches(data.pages.map((page) => page.approvers), data.pages[0]?.admins ?? [], new Map(data.pages[0]?.exact ?? [])),
  });
}

const rowsOf = (page) => page?.data ?? [];

/** data: { rows: the people loaded so far, total: how many there are in all (null when the server does not say) }. */
export function usePeopleInfinite(identifier, enabled, filters = {}) {
  return useInfiniteQuery({
    queryKey: keys.users({ identifier, filters }, 'infinite'),
    enabled,
    queryFn: ({ pageParam, signal }) => peopleApi.usersPage(identifier, pageParam, signal, filters),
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

'use client';

import { useQuery } from '@tanstack/react-query';
import { bookingsApi, peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { loadAllPages } from '@/features/people/people';

export const NCO_ROLE = 'vice_approver';

// "11" or "11,12" (the domain filter) -> [11, 12]; '' -> [] (all domains)
export const typeIds = (types) =>
  String(types ?? '')
    .split(',')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);

// The handlers that are a מש"ק תחום: in one of the chosen domains, or in any domain when none is chosen.
// /handlers answers every handling role (also מפקדי תחום) without the role, so it is matched with the role holders
// list, which carries each person's role per domain.
export function topicNcos(handlers, roleHolders, types = []) {
  const ncos = new Set(
    (roleHolders ?? [])
      .filter((person) =>
        (person.permissions ?? []).some(
          (permission) => permission.role === NCO_ROLE && (types.length === 0 || types.includes(Number(permission.booking_type_id))),
        ),
      )
      .map((person) => person.uuid),
  );
  return (handlers ?? []).filter((person) => ncos.has(person.uuid));
}

// The options of the filter. A person already chosen (a saved view, a link, or a domain changed after choosing them)
// stays in the list even when they no longer fit, so the active filter is visible and can be cleared.
export function withChosen(options, handlers, chosenUuid) {
  if (!chosenUuid || options.some((person) => person.uuid === chosenUuid)) return options;
  const known = (handlers ?? []).find((person) => person.uuid === chosenUuid);
  return [...options, { uuid: chosenUuid, full_name: known?.full_name ?? 'משתמש שנבחר' }];
}

// null while loading; then the מש"קי תחום to filter by (types: the domain filter's value)
export function useTopicNcos(enabled, types = '', chosenUuid = '') {
  const handlers = useQuery({ queryKey: keys.handlers, queryFn: ({ signal }) => bookingsApi.handlers(signal), enabled, staleTime: 5 * 60_000 });
  const holders = useQuery({
    queryKey: [...keys.handlers, 'nco-roles'],
    // every page, not the default 10 (200 people), so no מש"ק drops out of the list in a large unit
    queryFn: ({ signal }) => loadAllPages((page) => peopleApi.approvers('', signal, page), { maxPages: 100 }),
    enabled,
    staleTime: 5 * 60_000,
  });
  // the handlers could not be loaded: only a person already chosen, so an active filter can still be cleared
  if (handlers.isError) return withChosen([], [], chosenUuid);
  if (!handlers.data) return null;
  // the roles could not be loaded: the unfiltered handlers, so the filter still works
  if (holders.isError) return withChosen(handlers.data, handlers.data, chosenUuid);
  if (!holders.data) return null;
  return withChosen(topicNcos(handlers.data, holders.data, typeIds(types)), handlers.data, chosenUuid);
}

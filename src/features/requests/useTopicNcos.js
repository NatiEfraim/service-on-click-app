'use client';

import { useQuery } from '@tanstack/react-query';
import { bookingsApi, peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useUnitSelection } from '@/lib/useUnitSelection';
import { loadAllPages } from '@/features/people/people';

const NCO_ROLE = 'vice_approver';

export const typeIds = (types) =>
  String(types ?? '')
    .split(',')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);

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

/** chosenUuid: one, or a comma list. */
export function withChosen(options, handlers, chosenUuid) {
  const missing = String(chosenUuid ?? '').split(',').filter((uuid) => uuid && !options.some((person) => person.uuid === uuid));
  if (!missing.length) return options;
  return [...options, ...missing.map((uuid) => ({ uuid, full_name: (handlers ?? []).find((person) => person.uuid === uuid)?.full_name ?? 'משתמש שנבחר' }))];
}

export function useTopicNcos(enabled, types = '', chosenUuid = '') {
  const { scoped, selected } = useUnitSelection();
  const handlers = useQuery(scoped({ queryKey: keys.handlers, queryFn: ({ signal, units }) => bookingsApi.handlers(signal, units), enabled, staleTime: 5 * 60_000 }));
  const holders = useQuery(scoped({
    queryKey: [...keys.handlers, 'nco-roles'],
    queryFn: ({ signal, units }) => loadAllPages((page) => peopleApi.approvers('', signal, page, { units }), { maxPages: 100 }),
    enabled,
    staleTime: 5 * 60_000,
  }));
  // somebody picked before the units changed may not be among theirs: the full list still knows the name
  const lost = Boolean(selected && handlers.data) && String(chosenUuid).split(',').some((uuid) => uuid && !handlers.data.some((person) => person.uuid === uuid));
  const everyone = useQuery({ queryKey: keys.handlers, queryFn: ({ signal }) => bookingsApi.handlers(signal), enabled: enabled && lost, staleTime: 5 * 60_000 });
  const known = [...(handlers.data ?? []), ...(everyone.data ?? [])];
  if (handlers.isError) return withChosen([], known, chosenUuid);
  if (!handlers.data) return null;
  if (holders.isError) return withChosen(handlers.data, known, chosenUuid);
  if (!holders.data) return null;
  return withChosen(topicNcos(handlers.data, holders.data, typeIds(types)), known, chosenUuid);
}

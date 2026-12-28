'use client';

import { useQuery } from '@tanstack/react-query';
import { bookingsApi, peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { loadAllPages } from '@/features/people/people';

const BARBER_TYPE = 5;

export const typeIds = (types) =>
  String(types ?? '')
    .split(',')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);

export const handlerRoleOf = (types) => (types.length > 0 && types.every((id) => id === BARBER_TYPE) ? 'barber' : 'vice_approver');

export function topicNcos(handlers, roleHolders, types = []) {
  const handles = ({ role, booking_type_id }) => {
    const id = Number(booking_type_id);
    if (handlerRoleOf(types) === 'barber') return id === BARBER_TYPE;
    return role === 'vice_approver' && id !== BARBER_TYPE && (types.length === 0 || types.includes(id));
  };
  const ncos = new Set((roleHolders ?? []).filter((person) => (person.permissions ?? []).some(handles)).map((person) => person.uuid));
  return (handlers ?? []).filter((person) => ncos.has(person.uuid));
}

export function withChosen(options, handlers, chosenUuid) {
  if (!chosenUuid || options.some((person) => person.uuid === chosenUuid)) return options;
  const known = (handlers ?? []).find((person) => person.uuid === chosenUuid);
  return [...options, { uuid: chosenUuid, full_name: known?.full_name ?? 'משתמש שנבחר' }];
}

export function useTopicNcos(enabled, types = '', chosenUuid = '') {
  const handlers = useQuery({ queryKey: keys.handlers, queryFn: ({ signal }) => bookingsApi.handlers(signal), enabled, staleTime: 5 * 60_000 });
  const holders = useQuery({
    queryKey: [...keys.handlers, 'nco-roles'],
    queryFn: ({ signal }) => loadAllPages((page) => peopleApi.approvers('', signal, page), { maxPages: 100 }),
    enabled,
    staleTime: 5 * 60_000,
  });
  if (handlers.isError) return withChosen([], [], chosenUuid);
  if (!handlers.data) return null;
  if (holders.isError) return withChosen(handlers.data, handlers.data, chosenUuid);
  if (!holders.data) return null;
  return withChosen(topicNcos(handlers.data, holders.data, typeIds(types)), handlers.data, chosenUuid);
}

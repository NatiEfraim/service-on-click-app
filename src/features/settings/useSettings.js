'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { settingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

export const SETTINGS_STALE_MS = 60_000;

export function settingsQueryOptions(unitId, bookingTypeId) {
  return {
    queryKey: keys.settings(unitId, bookingTypeId),
    queryFn: ({ signal }) => settingsApi.get(unitId, bookingTypeId, signal),
    staleTime: SETTINGS_STALE_MS,
  };
}

export function useSettingsQuery(unitId, bookingTypeId, enabled = true) {
  return useQuery({ ...settingsQueryOptions(unitId, bookingTypeId), enabled });
}

export async function reloadSettings(client, unitId, bookingTypeId) {
  await Promise.all([
    client.invalidateQueries({ queryKey: keys.settings(unitId, bookingTypeId) }),
    client.invalidateQueries({ queryKey: keys.auditAll }),
    client.invalidateQueries({ queryKey: keys.sync }),
  ]);
}

export function useReloadSettings(unitId, bookingTypeId) {
  const client = useQueryClient();
  return useCallback(() => reloadSettings(client, unitId, bookingTypeId), [client, unitId, bookingTypeId]);
}

export { handleWriteError } from '@/lib/useSaveMutation';

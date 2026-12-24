'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { settingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

const SETTINGS_STALE_MS = 60_000;

export function settingsQueryOptions(unitId, bookingTypeId, departmentId = null) {
  return {
    queryKey: keys.settings(unitId, bookingTypeId, departmentId),
    queryFn: ({ signal }) => settingsApi.get(unitId, bookingTypeId, signal, departmentId),
    staleTime: SETTINGS_STALE_MS,
  };
}

export function useSettingsQuery(unitId, bookingTypeId, enabled = true, departmentId = null) {
  return useQuery({ ...settingsQueryOptions(unitId, bookingTypeId, departmentId), enabled });
}

/** everyUnit: for what all units share (blocked dates, required attachments), so another unit's copy is not left old. */
export async function reloadSettings(client, unitId, bookingTypeId, { everyUnit = false } = {}) {
  await Promise.all([
    client.invalidateQueries(everyUnit
      ? { queryKey: keys.settingsAll, predicate: (query) => query.queryKey[2] === bookingTypeId }
      : { queryKey: keys.settings(unitId, bookingTypeId) }),
    client.invalidateQueries({ queryKey: keys.auditAll }),
    client.invalidateQueries({ queryKey: keys.sync }),
  ]);
}

export function useReloadSettings(unitId, bookingTypeId, everyUnit = false) {
  const client = useQueryClient();
  return useCallback(() => reloadSettings(client, unitId, bookingTypeId, { everyUnit }), [client, unitId, bookingTypeId, everyUnit]);
}

export { handleWriteError } from '@/lib/useSaveMutation';

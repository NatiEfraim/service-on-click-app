'use client';

import { useQuery } from '@tanstack/react-query';
import { awaitsExport } from '@/components/ui/PendingExportTag';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

const EXPORT_CHECK_MS = 60_000;

export const useOrgUnits = (enabled = true) =>
  useQuery({
    queryKey: keys.org,
    queryFn: ({ signal }) => orgApi.list(signal),
    enabled,
    refetchOnMount: 'always',
    refetchInterval: ({ state }) => (state.data?.some((unit) => awaitsExport(unit.is_exported)) ? EXPORT_CHECK_MS : false),
  });

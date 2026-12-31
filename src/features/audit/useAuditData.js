'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { auditApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { fmtPhone, isPhoneKey } from '@/lib/phone';
import { stationName } from '@/lib/targets';
import { useSession } from '@/providers/SessionProvider';
import { parsePermissionName, roleLabel } from '@/features/people/permissions';
import { PULL_SCOPE, rankGroupText } from './labels';

export function useShowValue() {
  const { statusLabel, typeName, unitName, departmentName } = useSession();
  const permission = (name) => {
    const parsed = parsePermissionName(String(name));
    return parsed ? `${roleLabel(parsed.role)} - ${typeName(parsed.bookingTypeId)}` : roleLabel(String(name));
  };
  return (key, value) => {
    if (Array.isArray(value) && (key === 'permissions' || key === 'roles')) return value.length ? value.map(permission).join(', ') : 'ללא';
    if (Array.isArray(value) && (key === 'booking_type_ids' || key === 'types')) return value.map(typeName).join(', ') || 'ללא';
    if (Array.isArray(value) && key === 'groups') return value.map(rankGroupText).join('; ') || 'ללא';
    if (Array.isArray(value) && value.every((item) => typeof item !== 'object')) return value.join(', ') || 'ללא';
    if (value === undefined || value === null || value === '') return '—';
    if (isPhoneKey(key)) return fmtPhone(value);
    if (key === 'from_stage' || key === 'to_stage') return stationName(value);
    if (key === 'warn_ratio') return `${Math.round(value * 100)}% מהיעד`;
    if (key === 'apply_to') return PULL_SCOPE[value] ?? String(value);
    if (key === 'unit_id') return unitName(value);
    if (key === 'department_id') return departmentName(value) ?? String(value);
    if (key === 'role') return permission(value);
    if (key.endsWith('status_id') && typeof value === 'number') return statusLabel(value);
    if (typeof value === 'boolean') return value ? 'כן' : 'לא';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  };
}

export function useAuditPages(params, enabled) {
  return useInfiniteQuery({
    queryKey: keys.audit(params),
    queryFn: ({ pageParam, signal }) => auditApi.list({ ...params, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page < last.meta.last_page ? last.meta.page + 1 : undefined),
    placeholderData: (previous) => previous,
    enabled,
  });
}

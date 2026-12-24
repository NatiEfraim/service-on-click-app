import { commandedTypeIds, viceApprovedCampTypeIds } from '@/lib/nav';
import { topicOf } from '@/lib/topicTypes';

const SYSTEM_RANK = { infosec: 1, ict: 2 };

export function domainTypeIds(me, catalog, unit, department = null) {
  const allIds = catalog.booking_types.map((type) => type.id);
  const picked = department ?? unit;
  const own = me.is_super_admin
    ? (picked ? (picked.booking_type_ids ?? allIds) : [])
    : [...new Set([...(me.route_owner_booking_types ?? []), ...commandedTypeIds(me), ...viceApprovedCampTypeIds(me)])];
  const catalogAt = (id) => allIds.indexOf(id);
  return own.toSorted((a, b) => (SYSTEM_RANK[topicOf(a)] ?? 0) - (SYSTEM_RANK[topicOf(b)] ?? 0) || catalogAt(a) - catalogAt(b));
}

import { settingsTypeIds } from '@/lib/unitPermissions';
import { topicOf } from '@/lib/topicTypes';

const SYSTEM_RANK = { infosec: 1, ict: 2 };

export function domainTypeIds(me, catalog, unit, department = null) {
  const allIds = catalog.booking_types.map((type) => type.id);
  const picked = department ?? unit;
  const own = me.is_super_admin
    ? (picked ? (picked.booking_type_ids ?? allIds) : [])
    : settingsTypeIds(me, unit?.id ?? me.user.unit_id);
  const catalogAt = (id) => allIds.indexOf(id);
  return own.toSorted((a, b) => (SYSTEM_RANK[topicOf(a)] ?? 0) - (SYSTEM_RANK[topicOf(b)] ?? 0) || catalogAt(a) - catalogAt(b));
}

import { statusName } from './statistics';

const BARBER = 5;

export function barberStatusTiles(statistics, catalog) {
  const counts = statistics?.booking_types.find((type) => type.booking_type_id === BARBER)?.by_status;
  if (!counts) return [];
  return (catalog?.booking_type_statuses?.[String(BARBER)] ?? []).map((id) => ({ id, label: statusName(catalog, id), count: counts[id] ?? 0 }));
}

export function reportChoices(me, catalog, pickedType = '') {
  const allowed = new Set((me.report_booking_types ?? []).map(Number));
  const types = (catalog.booking_types ?? []).filter((type) => allowed.has(Number(type.id)));
  const shown = pickedType === '' ? types : types.filter((type) => Number(type.id) === Number(pickedType));
  const reachable = new Set(shown.flatMap((type) => catalog.booking_type_statuses?.[String(type.id)] ?? []).map(Number));
  return { types, statuses: (catalog.statuses ?? []).filter((status) => reachable.has(Number(status.id))) };
}

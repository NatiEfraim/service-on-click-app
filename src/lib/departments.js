export function unitDepartments(catalog, unitId) {
  return (catalog.departments ?? []).filter((department) => department.unit_id === Number(unitId));
}

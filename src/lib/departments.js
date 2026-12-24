import { unitDisplayName } from './unitName';

export function unitDepartments(catalog, unitId) {
  return (catalog.departments ?? []).filter((department) => department.unit_id === Number(unitId));
}

/** The departments of a comma list of units; with more than one unit each says whose it is. */
export function departmentsOfUnits(catalog, units) {
  const ids = String(units ?? '').split(',').filter(Boolean);
  return ids.flatMap((id) => {
    const unit = (catalog.units ?? []).find((item) => String(item.id) === id);
    return unitDepartments(catalog, id).map((department) => ({ ...department, label: ids.length > 1 && unit ? `${department.name} · ${unitDisplayName(unit)}` : department.name }));
  });
}

/** The picked departments that still belong to one of the picked units. */
export function keepDepartments(catalog, units, departments) {
  const known = new Set(departmentsOfUnits(catalog, units).map((department) => String(department.id)));
  return String(departments ?? '').split(',').filter((id) => known.has(id)).join(',');
}

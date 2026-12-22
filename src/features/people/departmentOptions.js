import { DEPARTMENT_MUST_BE_SHARED, DEPARTMENT_REQUIRED } from './permissions';

const CONTROL_OFFICER_PERMISSION = /^(transportation_control_officer|out_unit_food_control_officer)_\d+$/;

export const holdsControlOfficerPermission = (permissions) =>
  (permissions ?? []).some((permission) => CONTROL_OFFICER_PERMISSION.test(permission?.name ?? permission));

export function catalogDepartmentsOf(catalog, unitId) {
  if (unitId === null || unitId === undefined) return [];
  return (catalog?.departments ?? []).filter((department) => department.unit_id === unitId && department.is_active !== false);
}

export function departmentChoices({ departments, officer, currentDepartment, currentName, unitChanged = false }) {
  const knowsShared = departments.some((department) => department.is_shared !== undefined);
  const options = officer && knowsShared ? departments.filter((department) => department.is_shared) : departments;
  const currentOutside =
    !unitChanged && currentDepartment !== null && !options.some((department) => department.id === currentDepartment)
      ? {
          id: currentDepartment,
          name: currentName ?? 'מחלקה',
          why: departments.some((department) => department.id === currentDepartment)
            ? 'לא מוכרת לאפליקציה'
            : departments.length === 0
              ? null
              : 'מושבתת',
        }
      : null;
  return { options, knowsShared, currentOutside };
}

export function departmentProblem({ chosen, departments, options, knowsShared, officer }) {
  if (chosen === null && departments.length > 0) return 'יש לבחור מחלקה למשתמש.';
  if (officer) {
    if (chosen === null) return DEPARTMENT_REQUIRED;
    if (knowsShared && !options.some((department) => department.id === chosen)) return DEPARTMENT_MUST_BE_SHARED;
  }
  return null;
}

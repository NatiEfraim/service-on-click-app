import { DEPARTMENT_MUST_BE_SHARED, DEPARTMENT_REQUIRED } from './permissions';

const CONTROL_OFFICER_PERMISSION = /^(transportation_control_officer|out_unit_food_control_officer)_\d+$/;

/** True when the user's permission names ("<role>_<bookingTypeId>") include a control-officer (רמ"ד תו"ב) role. */
export const holdsControlOfficerPermission = (permissions) =>
  (permissions ?? []).some((permission) => CONTROL_OFFICER_PERMISSION.test(permission?.name ?? permission));

/** Active departments of a unit, from the session catalog. */
export function catalogDepartmentsOf(catalog, unitId) {
  if (unitId === null || unitId === undefined) return [];
  return (catalog?.departments ?? []).filter((department) => department.unit_id === unitId && department.is_active !== false);
}

/**
 * What the department picker offers. A control officer may only choose a department shared with the app (when the list
 * says which are shared). The current department, when not among the options, is offered separately with the reason.
 */
export function departmentChoices({ departments, officer, currentDepartment, currentName, unitChanged = false }) {
  const knowsShared = departments.some((department) => department.is_shared !== undefined);
  const options = officer && knowsShared ? departments.filter((department) => department.is_shared) : departments;
  const currentOutside =
    !unitChanged && currentDepartment !== null && !options.some((department) => department.id === currentDepartment)
      ? {
          id: currentDepartment,
          name: currentName ?? 'מחלקה',
          // an empty list says nothing about the department, so it is not called disabled
          why: departments.some((department) => department.id === currentDepartment)
            ? 'לא מוכרת לאפליקציה'
            : departments.length === 0
              ? null
              : 'מושבתת',
        }
      : null;
  return { options, knowsShared, currentOutside };
}

/** The reason the chosen department cannot be saved, or null. Every user needs one unless the unit has none. */
export function departmentProblem({ chosen, departments, options, knowsShared, officer }) {
  if (chosen === null && departments.length > 0) return 'יש לבחור מחלקה למשתמש.';
  if (officer) {
    if (chosen === null) return DEPARTMENT_REQUIRED;
    if (knowsShared && !options.some((department) => department.id === chosen)) return DEPARTMENT_MUST_BE_SHARED;
  }
  return null;
}

export const OFFICER_DEPARTMENT_WARNING = 'למשתמשים עם הרשאות רמ"ד תו"ב חובה לבחור מחלקה משותפת.';

/**
 * Whether the permissions dialog shows (and validates) the department picker: only while a control-officer grant is
 * selected, or when a unit change forces a new department.
 */
export const departmentAreaShown = ({ officer, unitChanged = false }) => Boolean(officer || unitChanged);

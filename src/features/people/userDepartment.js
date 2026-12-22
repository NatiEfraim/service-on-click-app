import { DEPARTMENT_MUST_BE_SHARED } from './permissions';

/** The control-officer permissions: a person holding one sits only in a department the app knows (DepartmentRules). */
const CONTROL_OFFICER_PERMISSION = /^(transportation_control_officer|out_unit_food_control_officer)_\d+$/;

export const NO_DEPARTMENTS_YET = 'עדין לא הוגדר במערכת מחלקות עבור יחידה זאת';
export const PHONE_LOCKED_HINT = 'הטלפון כבר קיים (מ־Vatican) ולא ניתן לשנות אותו; ניתן להזין טלפון רק כשהשדה ריק.';
export const DETAILS_VIEW_ONLY = 'לצפייה בלבד: את פרטי המשתמש, היחידה והמחלקה מעדכן מנהל המערכת.';
export const OFFICER_WITHOUT_DEPARTMENT = 'רמ"ד תו"ב חייב להיות משויך למחלקה';
export const DEPARTMENT_SET_IN_DETAILS = 'את המחלקה בוחרים בחלון "פרטים".';
export const DEPARTMENT_SET_BY_SUPER_ADMIN = 'את המחלקה מעדכן מנהל המערכת בחלון "פרטים".';

const activeDepartmentsOf = (catalog, unitId) =>
  (catalog?.departments ?? []).filter((department) => department.unit_id === unitId && department.is_active !== false);

/**
 * The department select of a person: the active departments of unitId, the person's own unit unless the super admin moves
 * them to another one (the catalog holds those of the actor's unit, and every unit for the super admin). A control officer
 * (רמ"ד תו"ב) is offered only the departments the app knows, and is never left without one. In the person's own unit the
 * saved department stays listed even when it may no longer be picked, so the select shows what is saved.
 */
export function ownUnitDepartments(user, catalog, savedDepartment, unitId = user?.unit_id) {
  if (!user) return { options: [], hint: undefined, mustHave: false };
  const all = activeDepartmentsOf(catalog, unitId);
  if (!all.length) return { options: [], hint: NO_DEPARTMENTS_YET, mustHave: false };

  const officer = (user.permissions ?? []).some((permission) => CONTROL_OFFICER_PERMISSION.test(permission.name ?? ''));
  const offered = officer ? all.filter((department) => department.is_shared) : all;
  if (!offered.length) return { options: [], hint: DEPARTMENT_MUST_BE_SHARED, mustHave: true };

  const saved = savedDepartment === '' || unitId !== user.unit_id ? null : Number(savedDepartment);
  const options =
    saved !== null && !offered.some((department) => department.id === saved)
      ? [{ id: saved, name: `${user.department_name ?? 'מחלקה'} (לא זמינה לבחירה)` }, ...offered]
      : offered;

  return { options, hint: officer ? DEPARTMENT_MUST_BE_SHARED : undefined, mustHave: officer };
}

export function officerDepartmentProblem({ unitId, departmentId, catalog, superAdmin }) {
  const where = superAdmin ? DEPARTMENT_SET_IN_DETAILS : DEPARTMENT_SET_BY_SUPER_ADMIN;
  if (departmentId === null || departmentId === undefined) return `${OFFICER_WITHOUT_DEPARTMENT}. ${where}`;
  const offered = activeDepartmentsOf(catalog, unitId);
  const knowsShared = offered.some((department) => department.is_shared !== undefined);
  if (knowsShared && !offered.some((department) => department.id === Number(departmentId) && department.is_shared)) {
    return `${DEPARTMENT_MUST_BE_SHARED}. ${where}`;
  }
  return null;
}

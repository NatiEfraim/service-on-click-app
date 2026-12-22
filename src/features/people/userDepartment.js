import { DEPARTMENT_MUST_BE_SHARED } from './permissions';

/** The control-officer permissions: a person holding one sits only in a department the app knows (DepartmentRules). */
const CONTROL_OFFICER_PERMISSION = /^(transportation_control_officer|out_unit_food_control_officer)_\d+$/;

export const NO_DEPARTMENTS_YET = 'עדין לא הוגדר במערכת מחלקות עבור יחידה זאת';
export const PHONE_LOCKED_HINT = 'הטלפון כבר קיים (מ־Vatican) ולא ניתן לשנות אותו; ניתן להזין טלפון רק כשהשדה ריק.';

/**
 * The department select of a person the actor manages: the active departments of the person's own unit (the catalog holds
 * those of the actor's unit, and every unit for the super admin). A control officer (רמ"ד תו"ב) is offered only the
 * departments the app knows, and is never left without one. The saved department stays listed even when it may no longer
 * be picked, so the select shows what is saved.
 */
export function ownUnitDepartments(user, catalog, savedDepartment) {
  if (!user) return { options: [], hint: undefined, mustHave: false };
  const all = (catalog?.departments ?? []).filter((department) => department.unit_id === user.unit_id && department.is_active !== false);
  if (!all.length) return { options: [], hint: NO_DEPARTMENTS_YET, mustHave: false };

  const officer = (user.permissions ?? []).some((permission) => CONTROL_OFFICER_PERMISSION.test(permission.name ?? ''));
  const offered = officer ? all.filter((department) => department.is_shared) : all;
  if (!offered.length) return { options: [], hint: DEPARTMENT_MUST_BE_SHARED, mustHave: true };

  const saved = savedDepartment === '' ? null : Number(savedDepartment);
  const options =
    saved !== null && !offered.some((department) => department.id === saved)
      ? [{ id: saved, name: `${user.department_name ?? 'מחלקה'} (לא זמינה לבחירה)` }, ...offered]
      : offered;

  return { options, hint: officer ? DEPARTMENT_MUST_BE_SHARED : undefined, mustHave: officer };
}

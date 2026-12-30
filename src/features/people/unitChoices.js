import { searchKey } from '@/components/ui/SearchSelect';
import { missingStep, STEP_TAG } from '@/features/org/unitReadiness';

export const UNIT_FROM_VATICAN_HINT = 'היחידה מגיעה מ־Vatican ולא ניתן לשנות אותה.';
export const UNIT_LINKED_HINT = 'היחידה מקושרת ל־Vatican, ולכן לא ניתן לשנות אותה כאן.';
export const DEPARTMENT_FROM_VATICAN_HINT = 'המחלקה מגיעה מ־Vatican ולא ניתן לשנות אותה.';
export const READY_UNITS_HINT = 'אפשר לבחור רק יחידה שנוצרה, שיש לה מחלקה ושנשלחה לאפליקציה.';
export const NO_READY_UNITS = 'אין כרגע יחידה שאפשר להוסיף אליה משתמשים. יחידה נפתחת אחרי שנוצרה עם שם באפליקציה, נוספה לה מחלקה אחת לפחות והיא נשלחה לאפליקציה.';
export const UNIT_CHANGE_CANCELS = 'עם שמירת היחידה החדשה, כל הקריאות הפתוחות של המשתמש יבוטלו.';

export const detailsSaved = (canceled) =>
  canceled > 0 ? `פרטי המשתמש עודכנו. ${canceled} קריאות פתוחות של המשתמש בוטלו.` : 'פרטי המשתמש עודכנו.';

const choiceOf = (value, name, missing, ids) => ({ value, label: missing ? `${name} · ${STEP_TAG[missing]}` : name, missing, ...ids });

export function unitChoices(units, vaticanUnits, presentUnitId = null) {
  const own = (units ?? []).map((unit) =>
    choiceOf(String(unit.id), unit.name, unit.id === presentUnitId ? null : missingStep(unit), { unitId: unit.id }));
  const others = (vaticanUnits ?? [])
    .filter((unit) => !unit.used)
    .map((unit) => choiceOf(`vatican:${unit.vatican_id}`, unit.name, 'created', { vaticanId: unit.vatican_id }));
  return [...own, ...others].sort((a, b) => Number(a.missing !== null) - Number(b.missing !== null));
}

export function vaticanUnitOf(person, units) {
  const listed = person?.system_unit ?? null;
  const name = listed?.name || person?.unit?.trim() || null;
  if (!name) return { locked: false, name: null, unit: null, vaticanId: null };
  return {
    locked: true,
    name,
    unit: listed?.in_system ? (units ?? []).find((unit) => unit.id === listed.id) ?? null : null,
    vaticanId: listed?.vatican_id ?? null,
  };
}

export function vaticanDepartmentOf(person, departments) {
  const name = person?.department?.trim() || null;
  const key = searchKey(name);
  return { name, department: key === '' ? null : departments.find((department) => searchKey(department.name) === key) ?? null };
}

export const otherDepartmentHint = (name, departments) =>
  departments.length ? `ב־Vatican: ${name}. אין ביחידה מחלקה בשם הזה, יש לבחור מחלקה מהרשימה.` : `ב־Vatican: ${name}.`;

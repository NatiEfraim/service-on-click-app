export const NOT_IN_SYSTEM = 'לא במערכת';
export const UNIT_FROM_VATICAN_HINT = 'היחידה מגיעה מ־Vatican ולא ניתן לשנות אותה.';
export const UNIT_ADD_FIRST_HINT = 'יחידה של Vatican שעדיין לא במערכת יש להוסיף תחילה במסך משיכה מ-Vatican.';
export const UNIT_CHANGE_CANCELS = 'עם שמירת היחידה החדשה, כל הקריאות הפתוחות של המשתמש יבוטלו.';

export const detailsSaved = (canceled) =>
  canceled > 0 ? `פרטי המשתמש עודכנו. ${canceled} קריאות פתוחות של המשתמש בוטלו.` : 'פרטי המשתמש עודכנו.';

export function unitChoices(systemUnits, vaticanUnits) {
  const own = (systemUnits ?? []).map((unit) => ({ value: String(unit.id), label: unit.name, inSystem: true }));
  const others = (vaticanUnits ?? [])
    .filter((unit) => !unit.used)
    .map((unit) => ({ value: `vatican:${unit.vatican_id}`, label: `${unit.name} · ${NOT_IN_SYSTEM}`, inSystem: false }));
  return [...own, ...others];
}

export function vaticanUnitOf(person) {
  const unit = person?.system_unit ?? null;
  if (!unit) return { locked: false, unitId: null, name: null, problem: null };
  if (unit.in_system) return { locked: true, unitId: unit.id, name: unit.name, problem: null };
  const name = unit.vatican_name || unit.name;
  return {
    locked: true,
    unitId: null,
    name,
    problem: `יחידת המשתמש ב־Vatican (${name}) עדיין לא במערכת: יש להוסיף אותה תחילה במסך משיכה מ-Vatican.`,
  };
}

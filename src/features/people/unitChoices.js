/**
 * A person's unit (2026-12-22): a unit linked to Vatican (units.vatican_id) is Vatican's and is shown locked; otherwise the
 * super admin picks one out of every unit Vatican sent - those of the system can be picked, the ones only on Vatican's
 * list are shown but not (they have no letter, no booking types and are not in the org file: add them first).
 */
export const NOT_IN_SYSTEM = 'לא במערכת';
export const UNIT_FROM_VATICAN_HINT = 'היחידה מגיעה מ־Vatican ולא ניתן לשנות אותה.';
export const UNIT_ADD_FIRST_HINT = 'יחידה של Vatican שעדיין לא במערכת יש להוסיף תחילה במסך משיכה מ-Vatican.';

/**
 * The options of the unit select: the units of the system (catalog.units, pickable) and then Vatican's other units
 * (orgApi.vaticanUnits rows not `used`, shown with NOT_IN_SYSTEM and not pickable). value = the unit id as a string;
 * a Vatican-only unit gets 'vatican:<id>', which never matches a unit id.
 */
export function unitChoices(systemUnits, vaticanUnits) {
  const own = (systemUnits ?? []).map((unit) => ({ value: String(unit.id), label: unit.name, inSystem: true }));
  const others = (vaticanUnits ?? [])
    .filter((unit) => !unit.used)
    .map((unit) => ({ value: `vatican:${unit.vatican_id}`, label: `${unit.name} · ${NOT_IN_SYSTEM}`, inSystem: false }));
  return [...own, ...others];
}

/**
 * The unit Vatican gives a person looked up for a new user (lookup-vatican's system_unit): a unit of the system locks the
 * field to it; one only on Vatican's list blocks the creation until it is added; none leaves the choice to the super admin.
 */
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

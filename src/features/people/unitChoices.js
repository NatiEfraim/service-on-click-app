import { unitDisplayName } from '@/lib/unitName';

export const NOT_IN_SYSTEM = 'לא במערכת';
export const UNIT_FROM_VATICAN_HINT = 'היחידה מגיעה מ־Vatican ולא ניתן לשנות אותה.';
export const UNIT_ADD_FIRST_HINT = 'יחידה של Vatican שעדיין לא במערכת יש להוסיף תחילה במסך משיכה מ-Vatican.';

/** The units to assign a user to, by the site's names. */
export function unitChoices(systemUnits, vaticanUnits) {
  const own = (systemUnits ?? []).map((unit) => ({ value: String(unit.id), label: unit.name, inSystem: true }));
  const others = (vaticanUnits ?? [])
    .filter((unit) => !unit.used)
    .map((unit) => ({ value: `vatican:${unit.vatican_id}`, label: `${unit.name} · ${NOT_IN_SYSTEM}`, inSystem: false }));
  return [...own, ...others];
}

/** The unit Vatican gives the person: a locked field, by its Vatican name. */
export function vaticanUnitOf(person) {
  const unit = person?.system_unit ?? null;
  if (!unit) return { locked: false, unitId: null, name: null, problem: null };
  const name = unitDisplayName(unit);
  if (unit.in_system) return { locked: true, unitId: unit.id, name, problem: null };
  return {
    locked: true,
    unitId: null,
    name,
    problem: `יחידת המשתמש ב־Vatican (${name}) עדיין לא במערכת: יש להוסיף אותה תחילה במסך משיכה מ-Vatican.`,
  };
}

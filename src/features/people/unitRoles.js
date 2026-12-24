// Roles a user holds in units other than their own (the unit-roles API).
import { byRole, REQUESTER, roleLabel, shownValue } from './permissions';

export const INVALID_GRANT = 'התפקיד הזה כבר לא קיים בסוג הקריאה. יש להסיר אותו כדי לשמור.';
export const ROLES_REQUIRED = 'יש לבחור לפחות תפקיד אחד ביחידה. להסרת כולם יש להשתמש בכפתור ההסרה.';

/** The other units to pick from: those the user holds roles in first, then created ones, then those not created yet. */
export function otherUnitChoices(units, placements, ownUnitId) {
  const held = new Map((placements ?? []).map((placement) => [placement.unit_id, placement]));
  const known = new Set(units.map((unit) => unit.id));
  // a unit the user holds roles in but the options no longer list: still here, so the roles can be removed
  const unlisted = [...held.values()]
    .filter((placement) => !known.has(placement.unit_id))
    .map((placement) => ({ id: placement.unit_id, name: placement.unit_name ?? `יחידה ${placement.unit_id}`, in_system: placement.in_system, vatican_id: null, departments: [] }));
  const rank = (unit) => (unit.holds ? 0 : unit.in_system ? 1 : 2);
  return [...units, ...unlisted]
    .filter((unit) => unit.id !== ownUnitId)
    .map((unit) => ({ ...unit, holds: held.has(unit.id) }))
    .sort((a, b) => rank(a) - rank(b));
}

/** A matrix for PermissionsCards: the roles each booking type offers, plus what is held and no longer offered. */
export function buildUnitMatrix(bookingTypes, placement) {
  const rows = new Map();
  const rowOf = (bookingTypeId) => {
    const row = rows.get(bookingTypeId) ?? { bookingTypeId, cells: {} };
    rows.set(bookingTypeId, row);
    return row;
  };
  for (const type of bookingTypes) {
    for (const role of type.roles) rowOf(type.id).cells[role] = { value: false, lock: null };
  }
  for (const grant of placement?.roles ?? []) {
    const role = grant.role ?? 'unknown';
    const cells = rowOf(grant.booking_type_id).cells;
    const offered = Boolean(cells[role]) && grant.is_valid !== false;
    cells[role] = { value: true, lock: null, ...(offered ? {} : { invalid: INVALID_GRANT, label: grant.role_label ?? roleLabel(role, grant.booking_type_id) }) };
  }
  const sorted = [...rows.values()].sort((a, b) => a.bookingTypeId - b.bookingTypeId);
  const roles = [...new Set(sorted.flatMap((row) => Object.keys(row.cells)))].filter((role) => role !== REQUESTER).sort(byRole);
  return { roles, rows: sorted };
}

/** The roles as they will be saved, one per booking type, and whether an invalid one is still among them. */
export function chosenRoles(matrix, edits) {
  const roles = [];
  let invalid = false;
  for (const row of matrix.rows) {
    for (const [role, cell] of Object.entries(row.cells)) {
      if (shownValue(row, role, edits) !== true) continue;
      if (cell.invalid) invalid = true;
      roles.push({ booking_type_id: row.bookingTypeId, role });
    }
  }
  return { roles, invalid };
}

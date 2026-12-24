// Roles given for one unit alone (the unit-roles API): in other units, or in the user's own before it became theirs.
import { byRole, cellKey, DEPARTMENT_REQUIRED, grantChip, groupGrants, REQUESTER, roleLabel, shownValue, UNKNOWN_ROLE } from './permissions';

export const INVALID_GRANT = 'התפקיד הזה כבר לא קיים בסוג הקריאה. יש להסיר אותו כדי לשמור.';

export const DEPARTMENT_GONE = 'המחלקה שאליה מוגבלים התפקידים ביחידה זו כבר לא זמינה. יש לבחור מחלקה כדי לשמור.';
export const DEPARTMENT_GONE_NO_OTHER = 'המחלקה שאליה מוגבלים התפקידים ביחידה זו כבר לא זמינה, ואין ביחידה מחלקה אחרת לבחור. אפשר להסיר את כל התפקידים ביחידה.';
/** For roles that may cover a whole unit: not a control officer's, who must have a department. */
export const DEPARTMENT_GONE_OR_WHOLE_UNIT = 'המחלקה שאליה מוגבלים התפקידים ביחידה זו כבר לא זמינה, ואין ביחידה מחלקה אחרת לבחור. אפשר לבחור "כל היחידה", או להסיר את כל התפקידים ביחידה.';

export const NOT_MINE_TO_EDIT = 'התפקידים של המשתמש ביחידה הזו אינם מוגבלים למחלקה שלך. רק מנהל מערכת יכול לשנות אותם.';
export const DEPARTMENT_LOCKED = 'למשתמש יש ביחידה הזו תפקידים גם בתחומים שאינם בניהולך, ולכן רק מנהל מערכת יכול לשנות את המחלקה.';

/**
 * The department that limits every role of another unit. `picked`: undefined until the user touches it, null when they
 * cleared it (the whole unit). A limit that is saved is never dropped by itself: when its department can no longer be
 * saved (the server takes active ones only) `problem` blocks the save. `only`: the one department the caller may give
 * roles in. `locked`: roles of types the caller does not command share the limit, so the caller cannot change it. `shown`: there is a limit to show or to set.
 */
export function unitDepartment({ placement, departments, picked, officer, hasRoles, only = null }) {
  const savedId = placement?.department_id ?? null;
  const locked = placement?.has_other_roles === true;
  const shown = hasRoles && (officer || savedId !== null || only !== null);
  const id = only !== null && !placement ? only : shown && !locked && picked !== undefined ? picked : savedId;
  const offered = (wanted) => departments.some((department) => department.id === wanted);
  const gone = id !== null && !offered(id);
  return {
    shown,
    id,
    locked: locked || only !== null,
    changed: shown && only === null && id !== savedId,
    wholeUnit: shown && savedId !== null && id === null && !officer,
    // roles that covered the whole unit until now, about to be limited because of the control officer role
    narrows: shown && !locked && Boolean(placement) && savedId === null,
    outside: savedId !== null && !offered(savedId) ? { id: savedId, name: placement.department_name ?? 'מחלקה', why: 'לא זמינה' } : null,
    problem: !shown ? null : locked && (gone || (officer && id === null)) ? DEPARTMENT_LOCKED : gone ? (departments.length ? DEPARTMENT_GONE : officer ? DEPARTMENT_GONE_NO_OTHER : DEPARTMENT_GONE_OR_WHOLE_UNIT) : officer && id === null ? DEPARTMENT_REQUIRED : null,
  };
}

/** The [{ booking_type_id, role }] of one unit as grants, like those of the own unit. */
export const unitGrants = (roles) => groupGrants(roles.map((grant) => ({ role: grant.role ?? UNKNOWN_ROLE, bookingTypeId: grant.booking_type_id })));

/** The roles given apart in the user's own unit, or null. They are never part of the own-unit matrix. */
export const separateOwnRoles = (placements) => placements?.find((placement) => placement.is_own_unit === true) ?? null;

/** The `unit_roles` of a list row, for the people table; the own unit's (given apart from its regular roles) come first. */
export function unitRolesOf(row) {
  return (row.unit_roles ?? [])
    .map((entry) => ({
      unitId: entry.unit_id,
      unitName: entry.unit_name ?? `יחידה ${entry.unit_id}`,
      departmentName: entry.department_name ?? null,
      own: entry.unit_id === row.unit_id,
      grants: unitGrants(entry.roles),
    }))
    .filter((entry) => entry.grants.length)
    .sort((a, b) => Number(b.own) - Number(a.own));
}

/** One chip per role held in each unit, naming the unit; `unit` is its heading in the roles panel. */
export function unitRoleChips(unitRoles, domainName) {
  return (unitRoles ?? []).flatMap(({ unitId, unitName, departmentName, own, grants }) => {
    const unit = `${own ? `${unitName} (ניתן בנפרד)` : unitName}${departmentName ? `, מחלקה ${departmentName}` : ''}`;
    return grants.map((grant) => {
      const chip = grantChip(grant, domainName);
      return { key: `unit:${unitId}:${grant.role}`, tone: '', label: `${own ? 'ניתן בנפרד' : unitName} · ${chip.label}`, title: chip.title, unit, elsewhere: !own };
    });
  });
}

/**
 * The other units to pick from: those the user holds roles in first, then created ones, then those not created yet.
 * `catalogUnits` name a held unit the options lack as the options would: by the site's name, not Vatican's.
 */
export function otherUnitChoices(units, placements, ownUnitId, catalogUnits = []) {
  const held = new Map((placements ?? []).map((placement) => [placement.unit_id, placement]));
  const known = new Set(units.map((unit) => unit.id));
  // a unit the user holds roles in but the options no longer list: still here, so the roles can be removed
  const siteName = (id) => catalogUnits.find((unit) => unit.id === id)?.name;
  const unlisted = [...held.values()]
    .filter((placement) => !known.has(placement.unit_id))
    .map((placement) => ({ id: placement.unit_id, name: siteName(placement.unit_id) ?? placement.unit_name ?? `יחידה ${placement.unit_id}`, in_system: placement.in_system, vatican_id: null, departments: [] }));
  const rank = (unit) => (unit.holds ? 0 : unit.in_system ? 1 : 2);
  return [...units, ...unlisted]
    .filter((unit) => unit.id !== ownUnitId)
    .map((unit) => ({ ...unit, holds: held.has(unit.id) && !(held.get(unit.id).has_other_roles && !held.get(unit.id).roles.length) }))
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
    const role = grant.role ?? UNKNOWN_ROLE;
    const cells = rowOf(grant.booking_type_id).cells;
    const offered = Boolean(cells[role]) && grant.is_valid !== false;
    cells[role] = { value: true, lock: null, ...(offered ? {} : { invalid: INVALID_GRANT, label: grant.role_label ?? roleLabel(role, grant.booking_type_id) }) };
  }
  const sorted = [...rows.values()].sort((a, b) => a.bookingTypeId - b.bookingTypeId);
  const roles = [...new Set(sorted.flatMap((row) => Object.keys(row.cells)))].filter((role) => role !== REQUESTER).sort(byRole);
  return { roles, rows: sorted };
}

/** The edits that take every role of the matrix off. */
export function withoutRoles(matrix) {
  return Object.fromEntries(matrix.rows.flatMap((row) => Object.keys(row.cells).map((role) => [cellKey(role, row.bookingTypeId), false])));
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

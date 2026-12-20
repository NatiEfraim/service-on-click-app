import { cellKey, compareRoles, pendingChanges, shownValue } from './permissions';

/**
 * Roles in units other than the person's own (the API's user_units, 2026-12-20). The super admin gives them on the
 * permissions dialog, per unit - optionally limited to one department of it - one role per booking type. Saved through
 * POST / PUT / DELETE .../users/{uuid}/unit-roles(/{unitId}); the person's own unit keeps its matrix as before.
 *
 * A unit is drawn as the same cards as the own unit (PermissionsCards), from a "matrix": rows = the booking types, and in
 * each row one cell per role the type can be given there. A draft holds what the dialog changed in a unit:
 * { edits: { 'role:typeId': bool }, departmentId?: number|null, added?: true, removed?: true }.
 */

export const NO_DEPARTMENT_VALUE = '';

export const OTHER_UNITS_TITLE = 'תפקידים ביחידות נוספות';
export const OTHER_UNITS_HINT = 'שיבוץ באותם תפקידים ביחידה אחרת - לכל היחידה, או למחלקה אחת בה. התפקידים ביחידה של המשתמש נקבעים למעלה.';
export const NOT_IN_SYSTEM = 'לא במערכת';
export const NOT_IN_SYSTEM_TIP = 'יחידה מרשימת Vatican שעוד לא צורפה למערכת: התפקידים בה ייכנסו לתוקף כשתצורף.';
export const OFFICER_NEEDS_UNIT_DEPARTMENT = 'רמ"ד תו"ב ביחידה נוספת חייב מחלקה של אותה יחידה - יש לבחור מחלקה';

/** The cards of one unit: every booking type the options offer, with the role the person holds there (if any). */
export function unitMatrix(options, entry) {
  const held = new Map((entry?.roles ?? []).map((grant) => [Number(grant.booking_type_id), grant.role]));
  const rows = (options?.booking_types ?? [])
    .filter((type) => (type.roles ?? []).length)
    .map((type) => ({
      bookingTypeId: Number(type.id),
      cells: Object.fromEntries(type.roles.map((role) => [role, { value: held.get(Number(type.id)) === role, lock: null }])),
    }));

  // A role held that the options no longer offer stays on its card, so it can be taken away.
  for (const [bookingTypeId, role] of held) {
    if (!role) continue;
    let row = rows.find((candidate) => candidate.bookingTypeId === bookingTypeId);
    if (!row) {
      row = { bookingTypeId, cells: {} };
      rows.push(row);
    }
    if (!row.cells[role]) row.cells[role] = { value: true, lock: null };
  }

  rows.sort((a, b) => a.bookingTypeId - b.bookingTypeId);
  const roles = [...new Set(rows.flatMap((row) => Object.keys(row.cells)))].sort(compareRoles);
  return { roles, rows };
}

/** The role a card shows after the edits, or null. */
export function chosenRole(row, edits) {
  return Object.keys(row.cells).find((role) => shownValue(row, role, edits) === true) ?? null;
}

/** The edits after picking `role` on a card (null = no role): one role per booking type, as on the own unit's cards. */
export function pickRole(edits, row, role) {
  const updated = { ...edits };
  for (const [other, cell] of Object.entries(row.cells)) {
    if (cell.lock === null) updated[cellKey(other, row.bookingTypeId)] = other === role;
  }
  return updated;
}

const unitById = (options, unitId) => (options?.units ?? []).find((unit) => Number(unit.id) === Number(unitId)) ?? null;

/**
 * Every unit the dialog shows: the person's other units from the server, then the ones added in this dialog - each with
 * its cards, its department (as changed), what changed and the roles it will hold.
 */
export function buildUnitEntries({ data, options, drafts }) {
  const server = data?.units ?? [];
  const onServer = new Map(server.map((entry) => [Number(entry.unit_id), entry]));
  const added = Object.entries(drafts ?? {})
    .filter(([unitId, draft]) => draft?.added && !onServer.has(Number(unitId)))
    .map(([unitId]) => Number(unitId));

  return [...onServer.keys(), ...added].map((unitId) => {
    const entry = onServer.get(unitId) ?? null;
    const draft = drafts?.[unitId] ?? {};
    const option = unitById(options, unitId);
    const matrix = unitMatrix(options, entry);
    const edits = draft.edits ?? {};
    const serverDepartment = entry?.department_id ?? null;
    const departmentId = draft.departmentId !== undefined ? draft.departmentId : serverDepartment;
    const departments = option?.departments ?? [];
    const isNew = entry === null;
    const removed = Boolean(draft.removed);
    const cellChanges = removed ? [] : pendingChanges(matrix, edits);
    const departmentChanged = !removed && departmentId !== serverDepartment;

    const changes = removed
      ? (isNew ? [] : [{ kind: 'remove' }])
      : [
          ...(isNew ? [{ kind: 'add' }] : []),
          ...cellChanges.map((change) => ({ kind: 'cell', ...change })),
          ...(departmentChanged ? [{ kind: 'department' }] : []),
        ];

    return {
      unitId,
      unitName: entry?.unit_name ?? option?.name ?? `יחידה ${unitId}`,
      inSystem: entry?.in_system ?? option?.in_system ?? true,
      isOwnUnit: Boolean(entry?.is_own_unit),
      departments,
      departmentId,
      departmentName: departmentId == null ? null : (departments.find((department) => department.id === departmentId)?.name ?? entry?.department_name ?? null),
      matrix,
      edits,
      isNew,
      removed,
      changes,
      chosen: removed ? [] : matrix.rows.map((row) => ({ bookingTypeId: row.bookingTypeId, role: chosenRole(row, edits) })).filter((grant) => grant.role),
    };
  });
}

/** The cells changed in a unit, keyed as PermissionsCards marks them. */
export function changedCells(unit) {
  return new Set(unit.changes.filter((change) => change.kind === 'cell').map((change) => cellKey(change.role, change.bookingTypeId)));
}

/** The units the person can still be given roles in: not their own unit, not one already listed. System units first. */
export function unitChoices(options, ownUnitId, listedUnitIds) {
  const listed = new Set([...(listedUnitIds ?? [])].map(Number));
  return (options?.units ?? [])
    .filter((unit) => Number(unit.id) !== Number(ownUnitId) && !listed.has(Number(unit.id)))
    .map((unit) => ({ value: String(unit.id), label: unit.in_system ? unit.name : `${unit.name} (${NOT_IN_SYSTEM})` }));
}

/** The roles that need a department of the unit (the רמ"ד תו"ב roles). */
export function departmentRequiredRolesOf(options) {
  return new Set(options?.department_required_roles ?? ['transportation_control_officer', 'out_unit_food_control_officer']);
}

/** Why a unit cannot be saved as it is, or null. */
export function unitProblem(unit, departmentRequired) {
  if (unit.removed) return null;
  if (unit.isNew && unit.chosen.length === 0) return `לא נבחר תפקיד ביחידה ${unit.unitName} - יש לבחור תפקיד אחד לפחות, או להסיר אותה.`;
  if (unit.departmentId == null && unit.chosen.some((grant) => departmentRequired.has(grant.role))) {
    return `רמ"ד תו"ב ביחידה ${unit.unitName} חייב מחלקה של אותה יחידה - יש לבחור מחלקה.`;
  }
  return null;
}

/**
 * What the save sends for the units: one step per unit that changed - add (POST), save (PUT) or remove (DELETE). A unit
 * whose every role was taken off is removed.
 */
export function unitSteps(units, reason) {
  const why = reason?.trim() ? reason.trim() : null;
  const steps = [];

  for (const unit of units) {
    if (!unit.changes.length) continue;

    const roles = unit.chosen.map((grant) => ({ booking_type_id: grant.bookingTypeId, role: grant.role }));

    if (unit.removed || roles.length === 0) {
      if (!unit.isNew) steps.push({ action: 'remove', unitId: unit.unitId, reason: why });
      continue;
    }

    const body = { department_id: unit.departmentId ?? null, roles, reason: why };
    steps.push(unit.isNew ? { action: 'add', unitId: unit.unitId, body: { unit_id: unit.unitId, ...body } } : { action: 'save', unitId: unit.unitId, body });
  }

  return steps;
}

/** A short line for a unit's head: its department and how many booking types it holds a role on. */
export function unitSummary(unit) {
  if (unit.removed) return 'תוסר בשמירה';
  const where = unit.departmentId == null ? 'כל היחידה' : `מחלקה: ${unit.departmentName ?? 'מחלקה'}`;
  const count = unit.chosen.length;
  return `${where} · ${count ? `${count} תחומים משובצים` : 'אין שיבוץ'}`;
}

/**
 * The people lists' rows carry `unit_roles` - [{ unit_id, unit_name, department_name, roles: [{ booking_type_id, role }] }].
 * Each unit becomes one grant of the row (role `unit:<id>`), which grantChip() draws as one chip.
 */
export function otherUnitGrants(unitRoles) {
  return (unitRoles ?? [])
    .filter((unit) => (unit.roles ?? []).length)
    .map((unit) => ({
      role: `unit:${unit.unit_id}`,
      unitId: Number(unit.unit_id),
      unitName: unit.unit_name ?? `יחידה ${unit.unit_id}`,
      departmentName: unit.department_name ?? null,
      roles: unit.roles.map((grant) => ({ bookingTypeId: Number(grant.booking_type_id), role: grant.role })),
      bookingTypeIds: [...new Set(unit.roles.map((grant) => Number(grant.booking_type_id)))].sort((a, b) => a - b),
    }));
}

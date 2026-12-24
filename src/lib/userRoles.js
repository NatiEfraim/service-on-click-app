import { ROLE_NAME } from '@/lib/labels';

const RANK = [
  'super_admin',
  'admin',
  'admin_ict',
  'admin_infosec',
  'infosec_officer',
  'approver',
  'transportation_control_officer',
  'out_unit_food_control_officer',
  'in_unit_food_control_officer',
  'vice_approver',
  'ict_handler',
  'interview_coordinator',
  'department_security_officer',
];

const PERMISSION = /^(.+)_(\d+)$/;

/** 'approver_3' as { role, typeId }, or null. */
export function parsePermission(name) {
  const match = PERMISSION.exec(name);
  return match ? { role: match[1], typeId: Number(match[2]) } : null;
}

export const roleRank = (role) => (RANK.includes(role) ? RANK.indexOf(role) : RANK.length);

export function userRoles(me) {
  if (me.is_super_admin) return [{ label: ROLE_NAME.super_admin, typeIds: [] }];
  const byLabel = new Map();
  const add = (role, typeId) => {
    if (role === 'user' || !ROLE_NAME[role]) return;
    const label = ROLE_NAME[role];
    const rank = roleRank(role);
    const entry = byLabel.get(label) ?? { label, rank, typeIds: [] };
    entry.rank = Math.min(entry.rank, rank);
    if (typeId != null && !entry.typeIds.includes(typeId)) entry.typeIds.push(typeId);
    byLabel.set(label, entry);
  };
  if (!me.view_as) for (const role of me.roles ?? []) add(role, null);
  for (const permission of me.permissions ?? []) {
    const parsed = parsePermission(permission);
    if (parsed) add(parsed.role, parsed.typeId);
  }
  return [...byLabel.values()]
    .sort((a, b) => a.rank - b.rank)
    .map(({ label, typeIds }) => ({ label, typeIds: typeIds.sort((a, b) => a - b) }));
}

/** Every role held, in any unit, as one list. */
export const rolesAnywhere = (me) => userRoles({ ...me, permissions: me.all_permissions ?? me.permissions });

const CONTROL_OFFICER_ROLE = { 8: 'transportation_control_officer', 10: 'out_unit_food_control_officer' };
const ABOVE_OFFICER = ['vice_approver', 'approver', 'admin'];

/** The own-unit types seen for the user's own department alone (the API's User::isDepartmentScopedControlOfficer). */
function departmentTypeIds(permissions) {
  const held = new Set(permissions);
  return Object.entries(CONTROL_OFFICER_ROLE)
    .filter(([id, role]) => held.has(`${role}_${id}`) && !ABOVE_OFFICER.some((above) => held.has(`${above}_${id}`)))
    .map(([id]) => Number(id));
}

/**
 * The roles by unit, the own unit first. `department` is the one the roles are limited to; its `typeIds` name the types
 * limited when others are not. `noDepartment` (same `typeIds`): a control officer without a department, who gets only the
 * requests that belong to none. `separate` marks roles given apart in the own unit. A super admin has no units to list.
 */
export function unitAccess(me) {
  if (me.is_super_admin) return [];
  const { user } = me;
  const limited = me.view_as ? [] : departmentTypeIds(me.permissions ?? []);
  const roles = userRoles({ ...me, roles: [] });
  const allLimited = roles.every((role) => role.typeIds.every((id) => limited.includes(id)));
  const limit = limited.length ? { typeIds: allLimited ? null : limited } : null;
  const placed = user.department_id != null || Boolean(user.department_name);
  const own = {
    key: 'own',
    unitId: user.unit_id,
    unitName: user.unit_name ?? null,
    own: true,
    separate: false,
    department: limit && placed ? { name: user.department_name ?? String(user.department_id), ...limit } : null,
    noDepartment: limit && !placed ? limit : null,
    roles,
    permissions: me.permissions ?? [],
  };
  const given = (me.unit_roles ?? [])
    .map((entry) => ({
      key: `unit:${entry.unit_id}`,
      unitId: entry.unit_id,
      unitName: entry.unit_name ?? null,
      own: entry.unit_id === user.unit_id,
      separate: entry.unit_id === user.unit_id,
      department: entry.department_id == null ? null : { name: entry.department_name ?? String(entry.department_id), typeIds: null },
      noDepartment: null,
      roles: userRoles({ permissions: entry.permissions }),
      permissions: entry.permissions ?? [],
    }))
    .filter((entry) => entry.roles.length)
    .sort((a, b) => Number(b.own) - Number(a.own) || (a.unitName ?? '').localeCompare(b.unitName ?? '', 'he'));
  return !roles.length && given.some((entry) => entry.separate) ? given : [own, ...given];
}

/** A merged list of roles would hide something: several units, roles given apart, or a department limit. */
export const needsUnitList = (units) => inSeveralUnits(units) || units.some((unit) => unit.separate || unit.department || unit.noDepartment);

export const inSeveralUnits = (units) => new Set(units.map((unit) => unit.unitId)).size > 1;

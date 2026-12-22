import { ROLE_NAME } from '@/lib/labels';
import { hasOwnRoute, routeRoleLabel, routeRoles } from '@/lib/routeTypes';
import { INFOSEC_TYPES, isTopicType, topicHandlerRole } from '@/lib/topicTypes';

const ROLE_ORDER = ['commander', 'admin', 'admin_ict', 'admin_infosec', 'approver', 'vice_approver', 'transportation_control_officer', 'out_unit_food_control_officer', 'in_unit_food_control_officer', 'ict_handler', 'infosec_officer', 'interview_coordinator', 'department_security_officer'];

const NOT_A_GRANT = new Set(['user', 'super_admin']);

const COMMANDER_FLAGS = [
  { role: 'admin', flag: 'is_admin' },
  { role: 'admin_ict', flag: 'is_admin_ict' },
  { role: 'admin_infosec', flag: 'is_admin_infosec' },
];
const COMMANDER_ROLES = new Set(COMMANDER_FLAGS.map((commander) => commander.role));
const SYSTEM_COMMANDER_ROLES = new Set(['admin_ict', 'admin_infosec']);

const roleRank = (role) => {
  const index = ROLE_ORDER.indexOf(role);
  return index === -1 ? ROLE_ORDER.length : index;
};

const byRole = (a, b) => roleRank(a) - roleRank(b) || a.localeCompare(b);

/** The order roles show in (commanders first), for any list of role names. */
export const compareRoles = byRole;

export const roleLabel = (role, bookingTypeId) => (bookingTypeId != null ? routeRoleLabel(role, bookingTypeId) : null) ?? ROLE_NAME[role] ?? role;

const PERMISSION_NAME = /^(.+)_(\d+)$/;

export function parsePermissionName(name) {
  const match = PERMISSION_NAME.exec(name.trim());
  return match ? { role: match[1], bookingTypeId: Number(match[2]) } : null;
}

function groupGrants(entries) {
  const ids = new Map();
  for (const { role, bookingTypeId } of entries) {
    if (NOT_A_GRANT.has(role)) continue;
    const set = ids.get(role) ?? new Set();
    set.add(bookingTypeId);
    ids.set(role, set);
  }
  return [...ids]
    .sort(([a], [b]) => byRole(a, b))
    .map(([role, set]) => ({ role, bookingTypeIds: [...set].sort((a, b) => a - b) }));
}

export function grantsFromPermissionNames(names) {
  const parsed = names.map(parsePermissionName).filter((entry) => entry !== null);
  const grants = groupGrants(parsed);

  const requesterIds = [...new Set(parsed.filter((entry) => entry.role === REQUESTER).map((entry) => entry.bookingTypeId))];
  if (requesterIds.length) grants.push({ role: REQUESTER, bookingTypeIds: requesterIds.sort((a, b) => a - b) });

  return grants;
}

export function grantsFromApprover(row) {
  return groupGrants(row.permissions.map((permission) => ({ role: permission.role, bookingTypeId: permission.booking_type_id })));
}

const MAX_NAMED_DOMAINS = 2;

/**
 * One chip for a unit the person holds roles in besides their own (otherUnitGrants in unitRoles.js): the unit (and
 * department), then the role and the booking type when it is one, else how many booking types.
 */
export function otherUnitChip(grant, domainName) {
  const where = grant.departmentName ? `${grant.unitName} · ${grant.departmentName}` : grant.unitName;
  const kept = new Set(grant.bookingTypeIds ?? []);
  const roles = (grant.roles ?? []).filter((entry) => kept.has(entry.bookingTypeId));
  const distinct = [...new Set(roles.map((entry) => entry.role))].sort(byRole);
  const what = distinct.length === 1
    ? `${roleLabel(distinct[0])}${roles.length === 1 ? ` ${domainName(roles[0].bookingTypeId)}` : ` · ${roles.length} תחומים`}`
    : `${roles.length} תחומים`;
  const detail = distinct
    .map((role) => `${roleLabel(role)}: ${roles.filter((entry) => entry.role === role).map((entry) => domainName(entry.bookingTypeId)).join(', ')}`)
    .join('; ');
  return { label: `${where}: ${what}`, title: `${where} - ${detail}` };
}

export function grantChip(grant, domainName) {
  if (grant.unitId != null) return otherUnitChip(grant, domainName);
  const role = roleLabel(grant.role);
  if (grant.bookingTypeIds === null) return { label: role, title: role };
  const names = grant.bookingTypeIds.map(domainName);
  return {
    label: `${role}: ${names.length <= MAX_NAMED_DOMAINS ? names.join(', ') : `${names.length} תחומים`}`,
    title: `${role}: ${names.join(', ')}`,
  };
}

export function callerFrom(me) {
  const administered = new Set();
  const systemCommanded = new Set();
  for (const name of me.permissions) {
    const parsed = parsePermissionName(name);
    if (!parsed) continue;
    if (COMMANDER_ROLES.has(parsed.role)) administered.add(parsed.bookingTypeId);
    if (SYSTEM_COMMANDER_ROLES.has(parsed.role)) systemCommanded.add(parsed.bookingTypeId);
  }
  return { isSuperAdmin: me.is_super_admin, administered, systemCommanded, uuid: me.user.uuid };
}

export const LOCK_SELF = 'לא ניתן לשנות את ההרשאות של עצמך';
export const LOCK_DOMAIN = 'ניתן לשבץ רק בתחומים שבניהולך';

export const LOCK_SUPER_ADMIN_ONLY = 'רק מנהל מערכת יכול לשבץ בתפקיד זה';

const SUPER_ADMIN_ONLY_ROLES = new Set(['infosec_officer', 'ict_handler', 'department_security_officer', 'interview_coordinator']);

export const LOCK_TOPIC = 'רק מנהל מערכת משבץ בתחומי ביטחון מידע ותקשוב';

export function lockReason(caller, targetUuid, bookingTypeId, role = null) {
  if (caller.isSuperAdmin) return null;
  if (targetUuid === caller.uuid) return LOCK_SELF;
  const own = caller.systemCommanded?.has(Number(bookingTypeId)) ?? false;
  if (isTopicType(bookingTypeId) && !own) return LOCK_TOPIC;
  if (role && (COMMANDER_ROLES.has(role) || (!own && SUPER_ADMIN_ONLY_ROLES.has(role)))) return LOCK_SUPER_ADMIN_ONLY;
  if (!own && !caller.administered.has(bookingTypeId)) return LOCK_DOMAIN;
  return null;
}

const FLAG = /^is_(.+)$/;

export const REQUESTER = 'user';
const isApproverSide = (role) => !COMMANDER_ROLES.has(role) && !NOT_A_GRANT.has(role);

const CONTROL_OFFICER_STATUSES = [14, 17, 18];

const CONTROL_OFFICER_TYPE = { transportation_control_officer: 8, out_unit_food_control_officer: 10 };
const CONTROL_OFFICER_ROLES = new Set(Object.keys(CONTROL_OFFICER_TYPE));

export const holdsControlOfficer = (grants) => grants.some((grant) => CONTROL_OFFICER_ROLES.has(grant.role));

export function controlOfficerTypesOf(catalog) {
  return Object.entries(catalog?.booking_type_statuses ?? {})
    .filter(([, statuses]) => statuses.some((status) => CONTROL_OFFICER_STATUSES.includes(status)))
    .map(([id]) => Number(id));
}

const ROUTE_ROLES = new Set(['department_security_officer', 'interview_coordinator']);

export function roleApplies(role, bookingTypeId) {
  const id = Number(bookingTypeId);
  if (role === 'admin_infosec') return INFOSEC_TYPES.includes(id);
  if (hasOwnRoute(id)) return routeRoles(id).some((candidate) => candidate.name === role);
  if (ROUTE_ROLES.has(role) || role === 'admin_ict') return false;
  const handler = topicHandlerRole(id);
  if (handler) return role === handler;
  if (role === 'infosec_officer' || role === 'ict_handler') return false;
  if (role === 'out_unit_food_control_officer') return id === 10;
  if (role === 'in_unit_food_control_officer') return id === 11;
  if (role === 'vice_approver') return id !== 5;
  if (CONTROL_OFFICER_ROLES.has(role)) return id === CONTROL_OFFICER_TYPE[role];
  return true;
}

export function buildMatrix({ approver, admin, permissionNames, caller, targetUuid, controlOfficerTypes }) {
  const rows = new Map();
  const put = (bookingTypeId, role, value) => {
    if (Number(bookingTypeId) === 5 && role === 'vice_approver') return;
    if (CONTROL_OFFICER_ROLES.has(role) && controlOfficerTypes && !controlOfficerTypes.includes(Number(bookingTypeId))) return;
    const row = rows.get(bookingTypeId) ?? { bookingTypeId, cells: {} };
    row.cells[role] = { value, lock: lockReason(caller, targetUuid, bookingTypeId, role) };
    rows.set(bookingTypeId, row);
  };

  for (const row of approver.permissions) {
    for (const [key, value] of Object.entries(row)) {
      const flag = FLAG.exec(key);
      if (flag && typeof value === 'boolean' && isApproverSide(flag[1])) put(row.booking_type_id, flag[1], value);
      else if (flag && flag[1] === REQUESTER && typeof value === 'boolean') put(row.booking_type_id, REQUESTER, value);
    }
  }

  const adminRows = caller.isSuperAdmin ? (admin?.permissions ?? []) : [];

  if (caller.isSuperAdmin && approver.permissions.length === 0) {
    const held = new Set(permissionNames);
    const roles = Object.keys(approver.role_options ?? {}).filter(isApproverSide);
    for (const row of adminRows) {
      for (const role of roles) if (roleApplies(role, row.booking_type_id)) put(row.booking_type_id, role, held.has(`${role}_${row.booking_type_id}`));
    }
  }

  for (const row of adminRows) {
    for (const { role, flag } of COMMANDER_FLAGS) {
      if (typeof row[flag] === 'boolean') put(row.booking_type_id, role, row[flag]);
    }
  }

  const sorted = [...rows.values()].sort((a, b) => a.bookingTypeId - b.bookingTypeId);
  const commanders = caller.isSuperAdmin ? COMMANDER_FLAGS.filter(({ flag }) => adminRows.some((row) => typeof row[flag] === 'boolean')).map(({ role }) => role) : [];
  const offered = sorted.length ? [...Object.keys(approver.role_options ?? {}).filter(isApproverSide), ...commanders] : [];
  const roles = [...new Set([...offered, ...sorted.flatMap((row) => Object.keys(row.cells))])].filter((role) => role !== REQUESTER).sort(byRole);
  return { roles, rows: sorted };
}

export const cellKey = (role, bookingTypeId) => `${role}:${bookingTypeId}`;

export function shownValue(row, role, edits) {
  const cell = row.cells[role];
  if (!cell) return undefined;
  if (cell.lock !== null) return cell.value;
  return edits[cellKey(role, row.bookingTypeId)] ?? cell.value;
}

const DEPARTMENT_REQUIRED_FLAGS = ['is_transportation_control_officer', 'is_out_unit_food_control_officer'];

export function departmentRequiredRoles(approver) {
  const flags = approver?.department_required_flags ?? DEPARTMENT_REQUIRED_FLAGS;
  return new Set(flags.map((flag) => flag.replace(/^is_/, '')));
}

export const DEPARTMENT_REQUIRED = 'רמ"ד תו"ב חייב להיות משויך למחלקה - יש לבחור מחלקה';
export const DEPARTMENT_MUST_BE_SHARED = 'רמ"ד תו"ב יכול להיות משויך רק למחלקה המוכרת לאפליקציה';

export const OFFICER_NEEDS_DEPARTMENT = 'כדי לשבץ כרמ"ד תו"ב יש לשייך את המשתמש למחלקה. ניתן לבחור מחלקה בפרטי משתמש.';
export const OFFICER_NEEDS_SHARED = 'רמ"ד תו"ב יכול להיות משויך רק למחלקה משותפת. ניתן לשנות את המחלקה בפרטי משתמש.';

export const OFFICER_HELD_BLOCKED = 'למשתמש יש הרשאת רמ"ד תו"ב אך אין לו מחלקה משותפת. יש להסיר את הרשאת רמ"ד תו"ב או לבחור מחלקה משותפת בפרטי משתמש לפני השמירה.';

export const OFFICER_NEEDS_DEPARTMENT_FOR_ADMIN = 'כדי לשבץ כרמ"ד תו"ב יש לשייך את המשתמש למחלקה. את המחלקה מעדכן מנהל המערכת בפרטי משתמש.';
export const OFFICER_NEEDS_SHARED_FOR_ADMIN = 'רמ"ד תו"ב יכול להיות משויך רק למחלקה משותפת. את המחלקה מעדכן מנהל המערכת בפרטי משתמש.';
export const OFFICER_HELD_BLOCKED_FOR_ADMIN = 'למשתמש יש הרשאת רמ"ד תו"ב אך אין לו מחלקה משותפת. יש להסיר את הרשאת רמ"ד תו"ב לפני השמירה; את המחלקה מעדכן מנהל המערכת בפרטי משתמש.';

/** True when any officer-role cell is on after the edits. */
export function officerHeldAfterSave(matrix, edits, officerRoles) {
  return matrix.rows.some((row) => [...officerRoles].some((role) => shownValue(row, role, edits) === true));
}

/**
 * Why a new control-officer (רמ"ד תו"ב) grant is blocked for a user in `departmentId`, or null when it is allowed.
 * A department whose sharing is unknown is allowed (the backend enforces it).
 */
export function officerDepartmentBlock({ departmentId, departments, superAdmin = true }) {
  if (departmentId === null || departmentId === undefined) return superAdmin ? OFFICER_NEEDS_DEPARTMENT : OFFICER_NEEDS_DEPARTMENT_FOR_ADMIN;
  const department = (departments ?? []).find((entry) => entry.id === departmentId);
  if (department?.is_shared !== false) return null;
  return superAdmin ? OFFICER_NEEDS_SHARED : OFFICER_NEEDS_SHARED_FOR_ADMIN;
}

export function pendingChanges(matrix, edits) {
  const changes = [];
  for (const row of matrix.rows) {
    for (const role of [...matrix.roles, REQUESTER]) {
      const cell = row.cells[role];
      const to = shownValue(row, role, edits);
      if (cell && to !== undefined && to !== cell.value) changes.push({ bookingTypeId: row.bookingTypeId, role, from: cell.value, to });
    }
  }
  return changes;
}

export function approverAssignments(matrix, edits) {
  const changed = new Set(pendingChanges(matrix, edits).filter((change) => !COMMANDER_ROLES.has(change.role)).map((change) => change.bookingTypeId));
  return matrix.rows
    .filter((row) => changed.has(row.bookingTypeId))
    .map((row) => {
      const assignment = { booking_type_id: row.bookingTypeId };
      for (const role of Object.keys(row.cells).sort(byRole)) {
        if (COMMANDER_ROLES.has(role) || role === REQUESTER) continue;
        assignment[`is_${role}`] = shownValue(row, role, edits) ?? false;
      }
      const requester = row.cells[REQUESTER];
      const asked = shownValue(row, REQUESTER, edits);
      if (requester && asked !== requester.value) assignment.is_user = asked;
      return assignment;
    });
}

export function adminAssignments(matrix, edits) {
  const byType = new Map();
  for (const change of pendingChanges(matrix, edits)) {
    if (!COMMANDER_ROLES.has(change.role)) continue;
    const entry = byType.get(change.bookingTypeId) ?? { booking_type_id: change.bookingTypeId };
    entry[COMMANDER_FLAGS.find(({ role }) => role === change.role).flag] = change.to;
    byType.set(change.bookingTypeId, entry);
  }
  return [...byType.values()];
}

export const REASON_MAX = 500;

export function reasonError(reason, required) {
  const text = reason.trim();
  if (!text) return required ? 'יש לציין סיבה לשינוי ההרשאות' : null;
  if (text.length > REASON_MAX) return `הסיבה יכולה להכיל עד ${REASON_MAX} תווים`;
  return null;
}

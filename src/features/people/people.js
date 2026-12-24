import { grantsFromApprover, grantsFromPermissionNames } from './permissions';
import { ICT_ROUTE_TYPES } from '@/lib/routeTypes';
import { INFOSEC_TYPES, isTopicType } from '@/lib/topicTypes';
import { COMMANDS } from '@/lib/nav';
import { unitRolesOf } from './unitRoles';

export const PAGE_SIZE = 20;

export const INACTIVE_LABEL = 'משתמש אינו פעיל';
export const INACTIVE_TIP = 'לא מופיע יותר ב-Vatican ביחידה שלו: התפקידים וההרשאות הוסרו והקריאות הפתוחות שלו בוטלו.';
export const INACTIVE_PERMISSIONS_TIP = 'משתמש אינו פעיל - אין לו תפקידים והרשאות, ולא ניתן לשבץ לו.';
export const INACTIVE_TAB = {
  label: 'משתמשים לא פעילים',
  note: 'משתמשים שכבר לא מופיעים ב-Vatican ביחידה שלהם. הם נשמרים במערכת לצפייה בלבד, בלי תפקידים והרשאות. מי שיופיע שוב בסנכרון יחזור כמשתמש רגיל.',
  emptyTitle: 'אין משתמשים לא פעילים',
  emptyText: 'כאן יופיעו משתמשים שהסנכרון מ-Vatican סימן כלא פעילים.',
};
export const INACTIVE_DETAILS =
  'משתמש אינו פעיל: הוא כבר לא מופיע ב-Vatican ביחידה שלו, ולכן התפקידים וההרשאות שלו הוסרו והקריאות הפתוחות שלו בוטלו. אם יופיע שוב בסנכרון, יחזור כמשתמש רגיל.';

const departmentOf = (row) => (row.department_id == null ? null : { id: row.department_id, name: row.department_name ?? null });

export function personFromUser(user) {
  return {
    uuid: user.uuid,
    canManage: user.can_manage !== false,
    name: user.name,
    personalNumber: user.personal_number,
    personalId: user.personal_id,
    phone: user.phone,
    unitId: user.unit_id ?? null,
    affiliation: { unitName: user.unit_name },
    department: departmentOf(user),
    isSuperAdmin: user.roles.some((role) => role.name === 'super_admin'),
    grants: grantsFromPermissionNames(user.permissions.map((permission) => permission.name)),
    unitRoles: unitRolesOf(user),
    exportedRole: user.is_exported_role,
    isDeleted: user.is_deleted === true,
  };
}

const COMMANDER_ROLES = ['admin', 'admin_ict', 'admin_infosec'];

/** Holds a command given for one unit alone. The commanders list names such a person too, without saying of what. */
const commandsAUnit = (person) => person.unitRoles.some((entry) => entry.grants.some((grant) => COMMANDER_ROLES.includes(grant.role)));

function commanderGrant() {
  return { role: 'commander', bookingTypeIds: null };
}

const NAME_COLLATOR = new Intl.Collator('he');

export function compareByName(a, b) {
  if (!a.name && !b.name) return 0;
  if (!a.name) return 1;
  if (!b.name) return -1;
  return NAME_COLLATOR.compare(a.name, b.name);
}

const holderRow = (row, grants, phone) => ({
  uuid: row.uuid,
  name: row.full_name,
  personalNumber: row.personal_number,
  personalId: null,
  phone,
  unitId: row.unit_id ?? null,
  affiliation: row.unit_name == null ? null : { unitName: row.unit_name },
  department: departmentOf(row),
  isSuperAdmin: row.is_super_admin === true,
  canManage: row.can_manage !== false,
  grants,
  unitRoles: unitRolesOf(row),
  exportedRole: row.is_exported_role,
});

/** A commander is said to command their own unit only when nothing else explains their place in the commanders list. */
export function mergeRoleHolders(approvers, admins) {
  const people = new Map();

  for (const row of approvers) {
    people.set(row.uuid, holderRow(row, grantsFromApprover(row), row.phone));
  }

  for (const row of admins) {
    const existing = people.get(row.uuid);
    if (row.is_super_admin) {
      if (!existing) people.set(row.uuid, holderRow(row, []));
    } else if (existing) {
      if (!commandsAUnit(existing) && !existing.grants.some((grant) => grant.role === 'commander')) existing.grants = [commanderGrant(), ...existing.grants];
      if (row.is_exported_role === false) existing.exportedRole = false;
    } else {
      const person = holderRow(row, []);
      people.set(row.uuid, commandsAUnit(person) ? person : { ...person, grants: [commanderGrant()] });
    }
  }

  return [...people.values()].sort(compareByName);
}

/** Server pages per batch of the role holders list: 10 of 20 = 200 people, the next batch when scrolled near the end. */
export const HOLDER_BATCH_PAGES = 10;

/**
 * The role holders loaded so far, batch after batch: the first batch merges the commanders in (as mergeRoleHolders), each
 * later batch is appended in its own name order, so rows already on screen never move. A person met again in a later
 * batch only gains the grants they did not have. `exact` (uuid -> { grants, phone }) replaces a commander's grants with
 * the exact ones read from their record (attachCommanderGrants).
 */
export function mergeHolderBatches(approverBatches, admins, exact = new Map()) {
  const seen = new Map();
  const out = [];
  approverBatches.forEach((approvers, index) => {
    for (const person of mergeRoleHolders(approvers, index === 0 ? admins : [])) {
      const existing = seen.get(person.uuid);
      if (existing) {
        existing.grants = [...existing.grants, ...person.grants.filter((grant) => !existing.grants.some((own) => own.role === grant.role))];
        continue;
      }
      seen.set(person.uuid, person);
      out.push(person);
    }
  });
  return out.map((person) => (exact.has(person.uuid) ? { ...person, ...exact.get(person.uuid) } : person));
}

export function campHoldersOnly(holders, keep = isCampType) {
  return campUsersOnly(holders, keep).filter((person) => person.grants.length || person.unitRoles.length);
}

export function campUsersOnly(people, keep = isCampType) {
  return people.map((person) => ({ ...person, grants: campGrants(person.grants, keep), unitRoles: campUnitRoles(person.unitRoles, keep) }));
}

const isCampType = (id) => !isTopicType(id);
const isIctType = (id) => ICT_ROUTE_TYPES.includes(Number(id));
const isInfosecType = (id) => INFOSEC_TYPES.includes(Number(id));

export function managerScope(me) {
  const elsewhere = (me.view_as ? [] : (me.unit_roles ?? [])).flatMap((entry) => entry.permissions ?? []).filter((permission) => COMMANDS.test(permission)).map((permission) => permission.split('_').at(-1));
  const commanded = [...(me.commanded_booking_types ?? []), ...elsewhere].map(Number);
  const scopes = [];
  if (commanded.some(isCampType) || Boolean(me.is_admin && !me.is_ict_admin && !me.is_infosec_admin)) scopes.push(isCampType);
  if (commanded.some(isIctType) || Boolean(me.is_ict_admin)) scopes.push(isIctType);
  if (commanded.some(isInfosecType) || Boolean(me.is_infosec_admin)) scopes.push(isInfosecType);
  if (!scopes.length) return isCampType;
  return (id) => scopes.some((inScope) => inScope(id));
}

function campGrants(grants, keep) {
  return grants
    .map((grant) => (grant.bookingTypeIds === null ? grant : { ...grant, bookingTypeIds: grant.bookingTypeIds.filter(keep) }))
    .filter((grant) => grant.bookingTypeIds === null || grant.bookingTypeIds.length);
}

function campUnitRoles(unitRoles, keep) {
  return (unitRoles ?? []).map((entry) => ({ ...entry, grants: campGrants(entry.grants, keep) })).filter((entry) => entry.grants.length);
}

const COUNT = new Intl.NumberFormat('he-IL');

export function totalText(total, one, many) {
  if (total === null || total === undefined) return '';
  return total === 1 ? `סה"כ ${one} אחד` : `סה"כ ${COUNT.format(total)} ${many}`;
}

export const COMMANDER_LOOKUPS_MAX = 12;

/** Reads the commanders' own records for their exact own-unit roles. One not read keeps what mergeRoleHolders could tell. */
export async function attachCommanderGrants(rows, loadUser) {
  const commanders = rows.filter((row) => !row.isSuperAdmin && (commandsAUnit(row) || row.grants.some((grant) => grant.role === 'commander')));
  if (!commanders.length || commanders.length > COMMANDER_LOOKUPS_MAX) return rows;
  const records = await Promise.all(commanders.map((row) => loadUser(row).catch(() => null)));
  const named = new Map();
  commanders.forEach((row, index) => {
    const record = records[index];
    if (!record?.permissions) return;
    const exact = grantsFromPermissionNames(record.permissions.map((permission) => permission.name)).filter((grant) => grant.role !== 'user');
    if (exact.length || commandsAUnit(row)) named.set(row.uuid, { grants: exact, phone: record.phone });
  });
  return rows.map((row) => (named.has(row.uuid) ? { ...row, ...named.get(row.uuid) } : row));
}

// Every page, to the last (a short one). The bound is only a guard against a server that never ends its list:
// 500 pages of 20 is 10,000 people, far past any real list of role holders.
const ALL_PAGES_GUARD = 500;

export async function loadAllPages(
  fetchPage,
  { pageSize = PAGE_SIZE, maxPages = ALL_PAGES_GUARD } = {},
) {
  const all = [];
  for (let page = 1; page <= maxPages; page++) {
    const rows = (await fetchPage(page)) ?? [];
    all.push(...rows);
    if (rows.length < pageSize) break;
  }
  return all;
}

// fixed widths for the people table's columns (by id), so a row whose role chips change never makes the browser
// re-share the widths of every column (table-layout: auto) and shift the whole table; roles take what is left
const PEOPLE_COL_WIDTHS = { user: '26%', affiliation: '20%', department: '18%', actions: '190px' };
export function peopleColWidths(columnIds) {
  return columnIds.map((id) => PEOPLE_COL_WIDTHS[id]);
}

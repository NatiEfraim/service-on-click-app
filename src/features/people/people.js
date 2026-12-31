import { grantsFromApprover, shownGrants } from './permissions';
import { isHiddenType } from '@/lib/hiddenTypes';
import { ICT_ROUTE_TYPES } from '@/lib/routeTypes';
import { INFOSEC_TYPES, isTopicType } from '@/lib/topicTypes';

export const PAGE_SIZE = 20;

export const INACTIVE_LABEL = 'משתמש אינו פעיל';
export const INACTIVE_TIP = 'לא מופיע יותר ב-Vatican ביחידה שלו: התפקידים וההרשאות הוסרו והקריאות הפתוחות שלו בוטלו.';
export const INACTIVE_PERMISSIONS_TIP = 'משתמש אינו פעיל - אין לו תפקידים והרשאות, ולא ניתן לשבץ לו.';
export const INACTIVE_TAB = {
  label: 'משתמשים לא פעילים',
  note: 'משתמשים שכבר לא מופיעים ב-Vatican ביחידה שלהם. הם נשמרים במערכת לצפייה בלבד, בלי תפקידים והרשאות. מי שיופיע שוב בסנכרון יחזור כמשתמש רגיל. את מי ש־Vatican לא מכיר אפשר להחזיר דרך "משתמש חדש".',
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
    affiliation: { unitName: user.unit_name },
    department: departmentOf(user),
    isSuperAdmin: user.roles.some((role) => role.name === 'super_admin'),
    grants: shownGrants(user.permissions),
    exportedRole: user.is_exported_role,
    isDeleted: user.is_deleted === true,
  };
}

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
  phone,
  affiliation: row.unit_name == null ? null : { unitName: row.unit_name },
  department: departmentOf(row),
  isSuperAdmin: row.is_super_admin === true,
  canManage: row.can_manage !== false,
  grants,
  exportedRole: row.is_exported_role,
});

export function mergeRoleHolders(approvers, admins) {
  const people = new Map();

  for (const row of approvers) {
    const grants = grantsFromApprover(row);
    if (!grants.length && row.permissions.some((permission) => isHiddenType(permission.booking_type_id))) continue;
    people.set(row.uuid, holderRow(row, grants, row.phone));
  }

  for (const row of admins) {
    const existing = people.get(row.uuid);
    if (row.is_super_admin) {
      if (!existing) people.set(row.uuid, holderRow(row, []));
    } else if (existing) {
      if (!existing.grants.some((grant) => grant.role === 'commander')) existing.grants = [commanderGrant(), ...existing.grants];
      if (row.is_exported_role === false) existing.exportedRole = false;
    } else {
      people.set(row.uuid, holderRow(row, [commanderGrant()]));
    }
  }

  return [...people.values()].sort(compareByName);
}

export function campHoldersOnly(holders, keep = isCampType) {
  return holders.map((person) => ({ ...person, grants: campGrants(person.grants, keep) })).filter((person) => person.grants.length);
}

export function campUsersOnly(people, keep = isCampType) {
  return people.map((person) => ({ ...person, grants: campGrants(person.grants, keep) }));
}

const isCampType = (id) => !isTopicType(id);
const isIctType = (id) => ICT_ROUTE_TYPES.includes(Number(id));
const isInfosecType = (id) => INFOSEC_TYPES.includes(Number(id));

export function managerScope(me) {
  const commanded = (me.commanded_booking_types ?? []).map(Number);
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

const COUNT = new Intl.NumberFormat('he-IL');

export function totalText(total, one, many) {
  if (total === null || total === undefined) return '';
  return total === 1 ? `סה"כ ${one} אחד` : `סה"כ ${COUNT.format(total)} ${many}`;
}

export const COMMANDER_LOOKUPS_MAX = 12;

export async function attachCommanderGrants(rows, loadUser) {
  const commanders = rows.filter((row) => row.grants.some((grant) => grant.role === 'commander'));
  if (!commanders.length || commanders.length > COMMANDER_LOOKUPS_MAX) return rows;
  const records = await Promise.all(commanders.map((row) => loadUser(row).catch(() => null)));
  const named = new Map();
  commanders.forEach((row, index) => {
    const record = records[index];
    if (!record?.permissions) return;
    const exact = shownGrants(record.permissions).filter((grant) => grant.role !== 'user');
    if (exact.length) named.set(row.uuid, { grants: exact, personalId: record.personal_id, phone: record.phone });
  });
  return rows.map((row) => (named.has(row.uuid) ? { ...row, ...named.get(row.uuid) } : row));
}

export async function loadAllPages(
  fetchPage,
  { pageSize = PAGE_SIZE, maxPages = 10 } = {},
) {
  const all = [];
  for (let page = 1; page <= maxPages; page++) {
    const rows = (await fetchPage(page)) ?? [];
    all.push(...rows);
    if (rows.length < pageSize) break;
  }
  return all;
}

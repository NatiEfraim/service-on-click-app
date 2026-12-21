import { grantsFromApprover, grantsFromPermissionNames } from './permissions';
import { otherUnitGrants } from './unitRoles';
import { ICT_ROUTE_TYPES } from '@/lib/routeTypes';
import { INFOSEC_TYPES, isTopicType } from '@/lib/topicTypes';

export const PAGE_SIZE = 20;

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
    // the own unit's roles, then one grant per other unit the person holds roles in (unit_roles)
    grants: [...grantsFromPermissionNames(user.permissions.map((permission) => permission.name)), ...otherUnitGrants(user.unit_roles)],
    // false while the person's access waits for the users export (undefined: an API without the field)
    exportedRole: user.is_exported_role,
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
  personalId: null,
  phone,
  affiliation: row.unit_name == null ? null : { unitName: row.unit_name },
  department: departmentOf(row),
  isSuperAdmin: row.is_super_admin === true,
  // false = shown to be seen only: a super admin, whom nobody changes from here
  canManage: row.can_manage !== false,
  grants,
  exportedRole: row.is_exported_role,
});

export function mergeRoleHolders(approvers, admins) {
  const people = new Map();

  for (const row of approvers) {
    people.set(row.uuid, holderRow(row, [...grantsFromApprover(row), ...otherUnitGrants(row.unit_roles)], row.phone));
  }

  for (const row of admins) {
    const existing = people.get(row.uuid);
    if (row.is_super_admin) {
      // the "מנהל מערכת" chip says it all: they command no domain of their own
      if (!existing) people.set(row.uuid, holderRow(row, []));
    } else if (existing) {
      if (!existing.grants.some((grant) => grant.role === 'commander')) existing.grants = [commanderGrant(), ...existing.grants];
      if (row.is_exported_role === false) existing.exportedRole = false;
    } else {
      people.set(row.uuid, holderRow(row, [commanderGrant(), ...otherUnitGrants(row.unit_roles)]));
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
  return holders.map((person) => ({ ...person, grants: campGrants(person.grants, keep) })).filter((person) => person.grants.length);
}

/**
 * Everyone, as a commander sees them. Who is under them is the server's decision (and its total counts exactly these
 * people), so nobody is dropped here: only the roles shown are cut to the commander's own domains.
 */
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

/** "סה״כ 1,248 משתמשים" - how many there are in all, not how many are loaded so far. '' while it is not known. */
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
    const exact = [
      ...grantsFromPermissionNames(record.permissions.map((permission) => permission.name)).filter((grant) => grant.role !== 'user'),
      ...otherUnitGrants(record.unit_roles),
    ];
    if (exact.length) named.set(row.uuid, { grants: exact, phone: record.phone });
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

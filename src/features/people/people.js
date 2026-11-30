
import { grantsFromApprover, grantsFromPermissionNames } from './permissions';
import { isTopicType } from '@/lib/topicTypes';

/** `PaginationEnum::PER_PAGE`: the lists of people come 20 to a page, with no total. */
export const PAGE_SIZE = 20;



/**
 * The person's department as the lists show it, or null when they have none. `department_name` can be null while the
 * id is set (the server did not load the relation for that call); the id is never mapped to a name here - the names
 * the console shows are the server's.
 */
const departmentOf = (row) => (row.department_id == null ? null : { id: row.department_id, name: row.department_name ?? null });

export function personFromUser(user) {
  return {
    uuid: user.uuid,
    name: user.name,
    personalNumber: user.personal_number,
    personalId: user.personal_id,
    phone: user.phone,
    affiliation: { unitName: user.unit_name },
    department: departmentOf(user),
    isSuperAdmin: user.roles.some((role) => role.name === 'super_admin'),
    grants: grantsFromPermissionNames(user.permissions.map((permission) => permission.name)),
  };
}

/**
 * The commanders come from `get-admins` without their domains, and without saying which command they hold - a camp's
 * (admin_N) or the service desk's (admin_ict_N) - so the chip names both until the person's record is read (attachCommanderGrants).
 */
function commanderGrant() {
  return { role: 'commander', bookingTypeIds: null };
}

const NAME_COLLATOR = new Intl.Collator('he');

/** Hebrew alphabetical; people without a name last. */
export function compareByName(a, b) {
  if (!a.name && !b.name) return 0;
  if (!a.name) return 1;
  if (!b.name) return -1;
  return NAME_COLLATOR.compare(a.name, b.name);
}

/**
 * One role holder as the people list shows them: from their API row, with their phone and grants. The list says
 * nothing about the unit, but `get-approvers` rows carry the department - and for a רמ"ד תו"ב that is what decides
 * which requests they see.
 */
const holderRow = (row, phone, grants) => ({
  uuid: row.uuid,
  name: row.full_name,
  personalNumber: row.personal_number,
  personalId: null,
  phone,
  affiliation: null,
  department: departmentOf(row),
  isSuperAdmin: false,
  grants,
});

/** Approvers and vice approvers, plus (for the super admin) the commanders - one row per person. */
export function mergeRoleHolders(approvers, admins) {
  const people = new Map();

  for (const row of approvers) {
    people.set(row.uuid, holderRow(row, row.phone, grantsFromApprover(row)));
  }

  for (const row of admins) {
    const existing = people.get(row.uuid);
    if (existing) {
      if (!existing.grants.some((grant) => grant.role === 'commander')) existing.grants = [commanderGrant(), ...existing.grants];
    } else {
      people.set(row.uuid, holderRow(row, null, [commanderGrant()]));
    }
  }

  return [...people.values()].sort(compareByName);
}

/**
 * The role holders as a camp commander sees them: only the מפקדת מחנה domains. A grant on ביטחון מידע / תקשוב (14-25) is
 * left out, and a person who holds no camp role at all is not listed (those are the super admin's to see and manage).
 */
export function campHoldersOnly(holders, keep = isCampType) {
  return holders.map((person) => ({ ...person, grants: campGrants(person.grants, keep) })).filter((person) => person.grants.length);
}

/**
 * "כל המשתמשים" as a camp commander sees it: people with no role at all (to give them one) and people with a camp role
 * (their ביטחון מידע / תקשוב roles left out); a person whose roles are all ביטחון מידע / תקשוב, and the super admins, are
 * not listed.
 */
export function campUsersOnly(people, keep = isCampType) {
  return people
    .filter((person) => !person.isSuperAdmin)
    .map((person) => ({ ...person, grants: campGrants(person.grants, keep), hadRoles: person.grants.length > 0 }))
    .filter((person) => !person.hadRoles || person.grants.length)
    .map(({ hadRoles: _hadRoles, ...person }) => person);
}

const isCampType = (id) => !isTopicType(id);
const isIctType = (id) => id >= 20 && id <= 25;

/**
 * The domains a system commander sees people on (frontend-management-access-guide): the camp commander the מפקדת מחנה
 * domains, the ICT commander (admin_ict) the תקשוב ones (20-25), one holding both their union.
 */
export function managerScope(me) {
  const camp = Boolean(me.is_admin);
  const ict = Boolean(me.is_ict_admin);
  if (ict && !camp) return isIctType;
  if (ict && camp) return (id) => isCampType(id) || isIctType(id);
  return isCampType;
}

/** A person's grants on the caller's domains only (a commander's grant names no domain and stays). */
function campGrants(grants, keep) {
  return grants
    .map((grant) => (grant.bookingTypeIds === null ? grant : { ...grant, bookingTypeIds: grant.bookingTypeIds.filter(keep) }))
    .filter((grant) => grant.bookingTypeIds === null || grant.bookingTypeIds.length);
}

/** More commanders than this and their records are not read one by one; their chips keep the generic word. */
export const COMMANDER_LOOKUPS_MAX = 12;

/**
 * Names each commander's command: the commanders' list says only that a person commands something, so the few of them
 * are read whole (`loadUser(row)`: the person's record from GET /users, with their permission names, or null), and the
 * generic chip gives way to the exact ones - "מפקד מחנה: רכב, מזון", "מפקד תקשוב: 6 תחומים". A record that cannot be read,
 * or a list too long to read, keeps the generic chip.
 */
export async function attachCommanderGrants(rows, loadUser) {
  const commanders = rows.filter((row) => row.grants.some((grant) => grant.role === 'commander'));
  if (!commanders.length || commanders.length > COMMANDER_LOOKUPS_MAX) return rows;
  const records = await Promise.all(commanders.map((row) => loadUser(row).catch(() => null)));
  const named = new Map();
  commanders.forEach((row, index) => {
    const record = records[index];
    if (!record?.permissions) return;
    const exact = grantsFromPermissionNames(record.permissions.map((permission) => permission.name)).filter((grant) => grant.role !== 'user');
    // the person's own record names their commands and every other role; nothing of the generic chip is left to say
    if (exact.length) named.set(row.uuid, exact);
  });
  return rows.map((row) => (named.has(row.uuid) ? { ...row, grants: named.get(row.uuid) } : row));
}

/** Reads a 20-per-page list with no total until a page is not full (or `maxPages`). */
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

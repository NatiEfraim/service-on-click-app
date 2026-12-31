import { byRole, cellKey, needsDepartment, REQUESTER, shownValue } from '@/features/people/permissions';
import { joinShort } from '@/lib/format';
import { isHiddenType } from '@/lib/hiddenTypes';

export const SCOPE = { NOBODY: 'none', ENTERING: 'new', EVERYBODY: 'all' };
export const NEW_GROUP = { rankIds: [], edits: {}, departmentId: null };

export const NO_RIGHTS = 'בלי הרשאות בתחומי מפקדת המחנה';

const CAR_BOOKING_ID = 1;
const MAX_NAMED_RANKS = 5;
const NO_RANK_NAME = 'ללא דרגה';
const NO_DEPARTMENTS = 'אין ליחידה מחלקה שהאפליקציה מכירה, ולכן אי אפשר לתת בה רמ"ד תו"ב.';
const RANK_MISSING = 'יש לבחור לפחות דרגה אחת.';
const DEPARTMENT_MISSING = 'לרמ"ד תו"ב חייבים לבחור מחלקה.';

export function rankChoices({ ranks = [], choices }) {
  const types = (choices?.booking_types ?? []).filter((type) => !isHiddenType(type.id));
  if (!types.length || !ranks.length) return null;
  return {
    ranks: ranks.map((rank) => ({ ...rank, name: rank.name ?? NO_RANK_NAME })),
    types,
    departments: choices.departments,
    departmentRoles: new Set(choices.roles.filter((role) => role.needs_department).map((role) => role.role)),
    previous: choices.previous,
  };
}

const peopleOf = (rank, scope) => (scope === SCOPE.NOBODY ? 0 : rank.new + (scope === SCOPE.EVERYBODY ? rank.existing : 0));

const ranksIn = (ranks, rankIds) => ranks.filter((rank) => rankIds.includes(rank.id));

export const peopleIn = (ranks, rankIds, scope) => ranksIn(ranks, rankIds).reduce((sum, rank) => sum + peopleOf(rank, scope), 0);

export const pickableRanks = (choices, scope, heldIds) => choices.ranks.filter((rank) => heldIds.includes(rank.id) || peopleOf(rank, scope) > 0);

export const restOf = (choices, groups) => choices.ranks.map((rank) => rank.id).filter((id) => !groups.some((group) => group.rankIds.includes(id)));

export function ranksText(choices, rankIds) {
  const names = ranksIn(choices.ranks, rankIds).map((rank) => rank.name);
  return names.length > 1 && names.length === choices.ranks.length ? 'כל הדרגות' : joinShort(names, MAX_NAMED_RANKS);
}

const carRanks = (choices, rankIds) => ranksIn(choices.ranks, rankIds).filter((rank) => rank.gets_car_booking);

function alwaysOrderCars(ranks) {
  const names = ranks.map((rank) => `ל${rank.name}`);
  const last = names.pop();
  return `${[names.join(', '), last].filter(Boolean).join(' ו')} תמיד יש אפשרות להזמין רכב`;
}

export function rolesMatrix(choices, rankIds) {
  const withCar = carRanks(choices, rankIds);
  const carLock = withCar.length > 0 && withCar.length === rankIds.length ? `${alwaysOrderCars(withCar)}.` : null;
  const cellOf = (role, type) => {
    if (role !== REQUESTER) return { value: false, lock: choices.departmentRoles.has(role) && !choices.departments.length ? NO_DEPARTMENTS : null };
    const lock = type.id === CAR_BOOKING_ID ? carLock : null;
    return { value: type.user_by_default || lock !== null, lock };
  };
  return {
    roles: [...new Set(choices.types.flatMap((type) => type.roles))].filter((role) => role !== REQUESTER).sort(byRole),
    rows: choices.types.map((type) => ({ bookingTypeId: type.id, cells: Object.fromEntries(type.roles.map((role) => [role, cellOf(role, type)])) })),
  };
}

export function groupGrants(choices, group) {
  const { roles, rows } = rolesMatrix(choices, group.rankIds);
  return [...roles, REQUESTER]
    .map((role) => ({ role, bookingTypeIds: rows.filter((row) => shownValue(row, role, group.edits) === true).map((row) => row.bookingTypeId) }))
    .filter((grant) => grant.bookingTypeIds.length);
}

export const hasOfficer = (choices, group) => needsDepartment(rolesMatrix(choices, group.rankIds), group.edits, choices.departmentRoles);

export function carNote(choices, group) {
  const withCar = carRanks(choices, group.rankIds);
  const row = rolesMatrix(choices, group.rankIds).rows.find((one) => one.bookingTypeId === CAR_BOOKING_ID);
  if (!withCar.length || !row || shownValue(row, REQUESTER, group.edits) !== false) return '';
  return `${alwaysOrderCars(withCar)}, גם אם היא לא מסומנת כאן.`;
}

export function groupProblem(choices, group) {
  if (!group.rankIds.length) return RANK_MISSING;
  return hasOfficer(choices, group) && group.departmentId === null ? DEPARTMENT_MISSING : null;
}

const groupBody = (choices, group) => ({
  rank_ids: group.rankIds,
  roles: groupGrants(choices, group).map((grant) => ({ role: grant.role, booking_type_ids: grant.bookingTypeIds })),
  ...(hasOfficer(choices, group) ? { department_id: group.departmentId } : {}),
});

export const sameGroup = (choices, one, other) => JSON.stringify(groupBody(choices, one)) === JSON.stringify(groupBody(choices, other));

export function pullBody(unitId, choices, scope, groups) {
  if (scope === SCOPE.NOBODY || !groups.length) return { unit_id: unitId };
  return { unit_id: unitId, apply_to: scope, booking_type_ids: choices.types.map((type) => type.id), groups: groups.map((group) => groupBody(choices, group)) };
}

function restoredGroup(choices, decidedIds, saved) {
  const rankIds = choices.ranks.map((rank) => rank.id).filter((id) => saved.rank_ids.includes(id));
  const isGiven = (role, typeId) => saved.roles.some((given) => given.role === role && given.booking_type_ids.includes(typeId));
  const decided = rolesMatrix(choices, rankIds).rows.filter((row) => decidedIds.includes(row.bookingTypeId));
  return {
    rankIds,
    edits: Object.fromEntries(decided.flatMap((row) => Object.keys(row.cells).map((role) => [cellKey(role, row.bookingTypeId), isGiven(role, row.bookingTypeId)]))),
    departmentId: choices.departments.some((department) => department.id === saved.department_id) ? saved.department_id : null,
  };
}

export function previousPull(choices) {
  const { previous } = choices;
  const groups = (previous?.groups ?? []).map((saved) => restoredGroup(choices, previous.booking_type_ids, saved)).filter((group) => group.rankIds.length);
  return groups.length ? { scope: previous.apply_to, groups } : null;
}

export function managementGiven(choices, scope, groups) {
  const people = new Map();
  for (const group of groups) {
    const count = peopleIn(choices.ranks, group.rankIds, scope);
    const roles = groupGrants(choices, group).map((grant) => grant.role).filter((role) => role !== REQUESTER);
    if (count) roles.forEach((role) => people.set(role, (people.get(role) ?? 0) + count));
  }
  return [...people].sort(([a], [b]) => byRole(a, b)).map(([role, count]) => ({ role, count }));
}

const GROUP_PATH = /^groups\.(\d+)\./;

export function groupErrors(fieldErrors) {
  const byGroup = {};
  for (const [path, messages] of Object.entries(fieldErrors ?? {})) {
    const index = GROUP_PATH.exec(path)?.[1];
    if (index !== undefined && messages[0]) byGroup[index] ??= messages[0];
  }
  return byGroup;
}

import { describe, expect, it } from 'vitest';
import { cellKey } from '@/features/people/permissions';
import { carNote, groupErrors, groupGrants, groupProblem, managementGiven, NEW_GROUP, peopleIn, pickableRanks, previousPull, pullBody, rankChoices, ranksText, restOf, rolesMatrix, SCOPE } from './rankRoles';

const EVERY_ROLE = ['user', 'vice_approver', 'approver', 'control_officer', 'admin'];
const type = (id, display_name) => ({ id, display_name, roles: EVERY_ROLE, user_by_default: id !== 1 });
const TYPES = [type(1, 'רכב שיתופי'), type(2, 'טיפולי רכב'), type(5, 'מספרה'), type(8, 'תיאום שינוע רכב'), type(10, 'מזון מחוץ ליחידה')];
const SEGEN = { id: 4, name: 'סגן', new: 3, existing: 10, gets_car_booking: true };
const SEREN = { id: 5, name: 'סרן', new: 0, existing: 4, gets_car_booking: true };
const CIVILIAN = { id: 9, name: 'אה"צ', new: 5, existing: 20, gets_car_booking: false };
const NONE = { id: 0, name: 'ללא דרגה', new: 1, existing: 2, gets_car_booking: false };

const answer = (choices = {}, ranks = [SEGEN, SEREN, CIVILIAN, NONE]) => ({
  data: { total: 45 },
  ranks,
  choices: {
    roles: EVERY_ROLE.map((role) => ({ role, label: role, needs_department: role === 'control_officer' })),
    booking_types: TYPES,
    departments: [{ id: 1, name: 'לוגיסטיקה' }, { id: 2, name: 'רפואה' }],
    previous: null,
    ...choices,
  },
});
const choices = rankChoices(answer());
const marks = (byRole, value = true) => Object.fromEntries(Object.entries(byRole).flatMap(([role, ids]) => ids.map((id) => [cellKey(role, id), value])));
const group = (rankIds, byRole = {}, departmentId = null) => ({ rankIds, edits: marks(byRole), departmentId });
const requesterOf = (rankIds) => Object.fromEntries(rolesMatrix(choices, rankIds).rows.map((row) => [row.bookingTypeId, row.cells.user]));

describe('what the window offers', () => {
  it('has the booking types of the unit, without the one the site hides', () => {
    expect(choices.types.map((one) => one.id)).toEqual([1, 2, 8, 10]);
  });
  it('has nothing to offer without ranks, without a type, or when the server does not know about ranks yet', () => {
    expect(rankChoices({ data: { total: 3 } })).toBeNull();
    expect(rankChoices(answer({}, []))).toBeNull();
    expect(rankChoices(answer({ booking_types: [type(5, 'מספרה')] }))).toBeNull();
  });
  it('gives the people without a rank a name of their own', () => {
    expect(rankChoices(answer({}, [{ ...NONE, name: null }])).ranks[0].name).toBe('ללא דרגה');
  });
  it('counts the people who enter, or everybody', () => {
    expect(peopleIn(choices.ranks, [4, 9], SCOPE.ENTERING)).toBe(8);
    expect(peopleIn(choices.ranks, [4, 9], SCOPE.EVERYBODY)).toBe(38);
    expect(peopleIn(choices.ranks, [], SCOPE.EVERYBODY)).toBe(0);
  });
  it('lists the ranks that have people, and the ones the group already holds', () => {
    const ids = (scope, held) => pickableRanks(choices, scope, held).map((rank) => rank.id);
    expect(ids(SCOPE.ENTERING, [])).toEqual([4, 9, 0]);
    expect(ids(SCOPE.ENTERING, [5])).toEqual([4, 5, 9, 0]);
    expect(ids(SCOPE.EVERYBODY, [])).toEqual([4, 5, 9, 0]);
  });
});

describe('the rights of a group', () => {
  it('open as what a new person gets today: opening requests, but not of cars', () => {
    expect(groupGrants(choices, { ...NEW_GROUP, rankIds: [9] })).toEqual([{ role: 'user', bookingTypeIds: [2, 8, 10] }]);
    expect(groupGrants(choices, NEW_GROUP)).toEqual([{ role: 'user', bookingTypeIds: [2, 8, 10] }]);
  });
  it('are listed in the order of the permissions window, opening requests last', () => {
    expect(rolesMatrix(choices, [9]).roles).toEqual(['admin', 'approver', 'vice_approver', 'control_officer']);
    expect(groupGrants(choices, group([9], { vice_approver: [2], admin: [8] })).map((grant) => grant.role)).toEqual(['admin', 'vice_approver', 'user']);
  });
  it('always hold car booking when all the ranks get it anyway', () => {
    expect(requesterOf([4, 5])[1]).toEqual({ value: true, lock: 'לסגן ולסרן תמיד יש אפשרות להזמין רכב.' });
    expect(requesterOf([4])[1]).toEqual({ value: true, lock: 'לסגן תמיד יש אפשרות להזמין רכב.' });
    expect(requesterOf([4])[2]).toEqual({ value: true, lock: null });
    expect(groupGrants(choices, { ...group([4]), edits: marks({ user: [1] }, false) })[0].bookingTypeIds).toContain(1);
  });
  it('leave car booking open when only some of the ranks get it anyway, and say who does', () => {
    expect(requesterOf([4, 9])[1]).toEqual({ value: false, lock: null });
    expect(requesterOf([])[1]).toEqual({ value: false, lock: null });
    expect(carNote(choices, group([4, 9]))).toBe('לסגן תמיד יש אפשרות להזמין רכב, גם אם היא לא מסומנת כאן.');
    expect(carNote(choices, group([4, 9], { user: [1] }))).toBe('');
    expect(carNote(choices, group([4]))).toBe('');
    expect(carNote(choices, group([9]))).toBe('');
  });
  it('have no officer in a unit without a department of officers', () => {
    const without = rankChoices(answer({ departments: [] }));
    const cells = rolesMatrix(without, [9]).rows[0].cells;
    expect(cells.control_officer.lock).toMatch(/אין ליחידה מחלק/);
    expect(cells.approver.lock).toBeNull();
    expect(groupGrants(without, group([9], { control_officer: [1] })).map((grant) => grant.role)).toEqual(['user']);
  });
});

describe('a group before it is added', () => {
  it('needs a rank, and a department when it has an officer', () => {
    expect(groupProblem(choices, group([]))).toBe('יש לבחור לפחות דרגה אחת.');
    expect(groupProblem(choices, group([9], { control_officer: [8] }))).toBe('לרמ"ד תו"ב חייבים לבחור מחלקה.');
    expect(groupProblem(choices, group([9], { control_officer: [8] }, 2))).toBeNull();
    expect(groupProblem(choices, group([9]))).toBeNull();
  });
  it('is named by its ranks', () => {
    expect(ranksText(choices, [4, 9])).toBe('סגן, אה"צ');
    expect(ranksText(choices, [0, 9, 5, 4])).toBe('כל הדרגות');
    const many = rankChoices(answer({}, [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({ ...CIVILIAN, id, name: `דרגה ${id}` }))));
    expect(ranksText(many, [1, 2, 3, 4, 5, 6, 7])).toBe('דרגה 1, דרגה 2, דרגה 3, דרגה 4, דרגה 5 ועוד 2');
  });
  it('leaves the other ranks to the default', () => {
    expect(restOf(choices, [group([4]), group([0, 9])])).toEqual([5]);
    expect(restOf(choices, [])).toEqual([4, 5, 9, 0]);
  });
});

describe('what the pull sends', () => {
  it('is only the unit when nothing was divided', () => {
    expect(pullBody(1, choices, SCOPE.NOBODY, [])).toEqual({ unit_id: 1 });
    expect(pullBody(1, choices, SCOPE.NOBODY, [group([4])])).toEqual({ unit_id: 1 });
    expect(pullBody(1, null, SCOPE.NOBODY, [])).toEqual({ unit_id: 1 });
  });
  it('is exactly what was marked, the types that were shown, and a department only with an officer', () => {
    const groups = [group([4, 5], { approver: [8] }, 2), group([9], { control_officer: [1, 8, 10] }, 2)];
    expect(pullBody(1, choices, SCOPE.EVERYBODY, groups)).toEqual({
      unit_id: 1,
      apply_to: 'all',
      booking_type_ids: [1, 2, 8, 10],
      groups: [
        { rank_ids: [4, 5], roles: [{ role: 'approver', booking_type_ids: [8] }, { role: 'user', booking_type_ids: [1, 2, 8, 10] }] },
        { rank_ids: [9], roles: [{ role: 'control_officer', booking_type_ids: [1, 8, 10] }, { role: 'user', booking_type_ids: [2, 8, 10] }], department_id: 2 },
      ],
    });
  });
  it('may be a role without opening requests, or nothing at all', () => {
    const none = marks({ user: [2, 8, 10] }, false);
    const groups = [{ rankIds: [9], edits: { ...none, ...marks({ approver: [8] }) }, departmentId: null }, { rankIds: [0], edits: none, departmentId: null }];
    expect(pullBody(1, choices, SCOPE.ENTERING, groups)).toMatchObject({
      apply_to: 'new',
      groups: [{ rank_ids: [9], roles: [{ role: 'approver', booking_type_ids: [8] }] }, { rank_ids: [0], roles: [] }],
    });
  });
});

describe('the last pull, offered again', () => {
  const previous = {
    apply_to: 'all',
    booking_type_ids: [1, 2, 5, 8],
    groups: [
      { rank_ids: [4, 77], department_id: 2, roles: [{ role: 'control_officer', booking_type_ids: [1] }, { role: 'user', booking_type_ids: [2, 5] }] },
      { rank_ids: [77], department_id: null, roles: [] },
    ],
  };
  it('comes back as it was, without ranks nobody has now and without the hidden type', () => {
    const now = rankChoices(answer({ previous }));
    const { scope, groups } = previousPull(now);
    expect(scope).toBe(SCOPE.EVERYBODY);
    expect(pullBody(1, now, scope, groups).groups).toEqual([
      { rank_ids: [4], roles: [{ role: 'control_officer', booking_type_ids: [1] }, { role: 'user', booking_type_ids: [1, 2, 10] }], department_id: 2 },
    ]);
  });
  it('asks for a department again when the old one is gone', () => {
    const now = rankChoices(answer({ previous, departments: [{ id: 1, name: 'לוגיסטיקה' }] }));
    expect(groupProblem(now, previousPull(now).groups[0])).toMatch(/מחלקה/);
  });
  it('is not offered when there was none or nothing of it is left', () => {
    expect(previousPull(choices)).toBeNull();
    expect(previousPull(rankChoices(answer({ previous: { ...previous, groups: [previous.groups[1]] } })))).toBeNull();
  });
});

describe('before a pull that gives management roles', () => {
  const groups = [group([4, 5], { approver: [8, 10], admin: [2] }), group([9], { approver: [1] })];
  it('says how many people get each of them', () => {
    expect(managementGiven(choices, SCOPE.EVERYBODY, groups)).toEqual([{ role: 'admin', count: 17 }, { role: 'approver', count: 42 }]);
    expect(managementGiven(choices, SCOPE.ENTERING, groups)).toEqual([{ role: 'admin', count: 3 }, { role: 'approver', count: 8 }]);
  });
  it('says nothing when nobody gets one', () => {
    expect(managementGiven(choices, SCOPE.ENTERING, [group([5], { approver: [8] }), group([9])])).toEqual([]);
    expect(managementGiven(choices, SCOPE.NOBODY, groups)).toEqual([]);
  });
});

describe('groupErrors', () => {
  it('puts what the server refused next to the group it is about', () => {
    expect(groupErrors({ 'groups.1.rank_ids': ['א'], 'groups.0.roles.2.booking_type_ids': ['ב'], 'groups.0.department_id': ['ג'], groups: ['ד'], unit_id: ['ה'] })).toEqual({ 0: 'ב', 1: 'א' });
    expect(groupErrors(undefined)).toEqual({});
  });
});

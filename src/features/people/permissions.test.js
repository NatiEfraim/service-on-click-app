import { describe, expect, it } from 'vitest';

import {
  adminAssignments,
  approverAssignments,
  roleApplies,
  buildMatrix,
  callerFrom,
  cellKey,
  departmentRequiredRoles,
  grantChip,
  grantsByLabel,
  grantsFromApprover,
  grantsFromPermissionNames,
  heldRoles,
  holdsControlOfficer,
  LOCK_DOMAIN,
  LOCK_SELF,
  LOCK_SUPER_ADMIN_ONLY,
  LOCK_TOPIC,
  lockReason,
  needsDepartment,
  parsePermissionName,
  pendingChanges,
  reasonError,
  REQUESTER,
  roleLabel,
  roleTip,
  rolesAfterPress,
  shownValue,
  withRowRoles,
} from './permissions';

describe('the requester flag (is_user: may open requests of the domain)', () => {
  const free = (value) => ({ value, lock: null });
  const matrix = {
    roles: ['approver', 'vice_approver'],
    rows: [{ bookingTypeId: 1, cells: { approver: free(false), vice_approver: free(false), [REQUESTER]: free(true) } }],
  };

  it('is read from the server row as its own cell, not as a role column', () => {
    const caller = { isSuperAdmin: true, administered: new Set(), uuid: 'me' };
    const built = buildMatrix({
      approver: { permissions: [{ booking_type_id: 1, is_approver: true, is_vice_approver: false, is_user: true }], role_options: { approver: 3, vice_approver: 4 } },
      admin: null,
      permissionNames: [],
      caller,
      targetUuid: 'someone',
    });
    expect(built.rows[0].cells[REQUESTER].value).toBe(true);
    expect(built.roles).not.toContain(REQUESTER);
  });

  it('is sent only when it was changed', () => {
    const onlyFlag = approverAssignments(matrix, { [cellKey(REQUESTER, 1)]: false });
    expect(onlyFlag).toEqual([{ booking_type_id: 1, is_approver: false, is_vice_approver: false, is_user: false }]);
  });

  it('is not sent when only a role changed (so a role change never touches it)', () => {
    const onlyRole = approverAssignments(matrix, { [cellKey('approver', 1)]: true });
    expect(onlyRole).toEqual([{ booking_type_id: 1, is_approver: true, is_vice_approver: false }]);
  });

  it('counts as a pending change of its own', () => {
    expect(pendingChanges(matrix, { [cellKey(REQUESTER, 1)]: false })).toEqual([{ bookingTypeId: 1, role: REQUESTER, from: true, to: false }]);
  });
});

const typeName = (id) => `תחום ${id}`;

describe('parsePermissionName', () => {
  it('splits the role from the booking type', () => {
    expect(parsePermissionName('approver_8')).toEqual({ role: 'approver', bookingTypeId: 8 });
    expect(parsePermissionName('vice_approver_13')).toEqual({ role: 'vice_approver', bookingTypeId: 13 });
    expect(parsePermissionName('transportation_control_officer_8')).toEqual({ role: 'transportation_control_officer', bookingTypeId: 8 });
  });

  it('refuses names that carry no booking type', () => {
    expect(parsePermissionName('approver')).toBeNull();
    expect(parsePermissionName('approver_x')).toBeNull();
  });
});

describe('grants', () => {
  it('groups permission names by role, in reading order, with the requester access named last', () => {
    const grants = grantsFromPermissionNames(['user_1', 'vice_approver_3', 'approver_8', 'vice_approver_1', 'admin_2', 'approver_3', 'user_8']);
    expect(grants).toEqual([
      { role: 'admin', bookingTypeIds: [2] },
      { role: 'approver', bookingTypeIds: [3, 8] },
      { role: 'vice_approver', bookingTypeIds: [1, 3] },
      { role: 'user', bookingTypeIds: [1, 8] },
    ]);
  });

  it('names a person who only opens requests as a requester, never "ללא תפקיד"', () => {
    const grants = grantsFromPermissionNames(['user_5', 'user_1', 'user_15']);
    expect(grants).toEqual([{ role: 'user', bookingTypeIds: [1, 5, 15] }]);
  });

  it('reads the rows of get-approvers', () => {
    const grants = grantsFromApprover({
      permissions: [
        { booking_type_id: 2, role: 'vice_approver', display_name: 'x', icon: null },
        { booking_type_id: 1, role: 'vice_approver', display_name: 'x', icon: null },
      ],
    });
    expect(grants).toEqual([{ role: 'vice_approver', bookingTypeIds: [1, 2] }]);
  });

  it('names up to two domains and counts more', () => {
    expect(grantChip({ role: 'approver', bookingTypeIds: [1, 2] }, typeName)).toEqual({ label: 'מפקד תחום: תחום 1, תחום 2', title: 'מפקד תחום: תחום 1, תחום 2' });
    expect(grantChip({ role: 'vice_approver', bookingTypeIds: [1, 2, 3] }, typeName)).toEqual({ label: 'מש"ק תחום: 3 תחומים', title: 'מש"ק תחום: תחום 1, תחום 2, תחום 3' });
  });

  it('shows only the role when the list does not say on which domains', () => {
    expect(grantChip({ role: 'admin', bookingTypeIds: null }, typeName).label).toBe('מפקד מחנה');
  });
});

const ADMIN_ME = { is_super_admin: false, permissions: ['admin_1', 'admin_2'], user: { uuid: 'me' } };
const SUPER_ME = { is_super_admin: true, permissions: [], user: { uuid: 'root' } };

describe('callerFrom / lockReason', () => {
  it('reads the booking types an admin administers from their own permissions', () => {
    const caller = callerFrom(ADMIN_ME);
    expect(caller.isSuperAdmin).toBe(false);
    expect([...caller.administered]).toEqual([1, 2]);
    expect(caller.uuid).toBe('me');
  });

  it('closes the own row and the domains an admin does not administer', () => {
    const caller = callerFrom(ADMIN_ME);
    expect(lockReason(caller, 'me', 1)).toBe(LOCK_SELF);
    expect(lockReason(caller, 'other', 1)).toBeNull();
    expect(lockReason(caller, 'other', 5)).toBe(LOCK_DOMAIN);
  });

  it('leaves everything open to the super admin', () => {
    const caller = callerFrom(SUPER_ME);
    expect(lockReason(caller, 'root', 99)).toBeNull();
  });

  it('keeps the ביטחון מידע and תקשוב roles for the super admin, even in a domain the admin administers', () => {
    const admin = callerFrom(ADMIN_ME);
    for (const role of ['infosec_officer', 'ict_handler', 'admin_ict', 'department_security_officer', 'interview_coordinator']) {
      expect(lockReason(admin, 'other', 1, role)).toBe(LOCK_SUPER_ADMIN_ONLY);
    }
    expect(lockReason(admin, 'other', 1, 'approver')).toBeNull();
    expect(lockReason(admin, 'other', 1, 'vice_approver')).toBeNull();
    expect(lockReason(callerFrom(SUPER_ME), 'other', 1, 'infosec_officer')).toBeNull();
  });

  it('closes every ביטחון מידע / תקשוב domain to anyone but the super admin, even one they hold a permission in', () => {
    const admin = callerFrom({ ...ADMIN_ME, permissions: [...ADMIN_ME.permissions, 'admin_23', 'admin_24'] });
    for (const id of [14, 15, 16, 20, 23, 24, 25]) {
      expect(lockReason(admin, 'other', id, 'vice_approver')).toBe(LOCK_TOPIC);
      expect(lockReason(admin, 'other', id, 'user')).toBe(LOCK_TOPIC);
    }
    expect(lockReason(callerFrom(SUPER_ME), 'other', 23, 'vice_approver')).toBeNull();
  });
});

const approverAnswer = (rows) => ({
  role_options: { approver: 3, vice_approver: 4 },
  user: { full_name: 'x', personal_number: '1' },
  permissions: rows.map((row) => ({
    booking_type_id: row.id,
    name: `type_${row.id}`,
    display_name: `ניהול ${row.id}`,
    icon: null,
    ...(row.approver !== undefined ? { is_approver: row.approver } : {}),
    ...(row.vice !== undefined ? { is_vice_approver: row.vice } : {}),
    ...(row.control !== undefined ? { is_transportation_control_officer: row.control } : {}),
  })),
});

const adminAnswer = (rows) => ({
  role_options: { admin: 2, admin_ict: 152 },
  user: { full_name: 'x', personal_number: '1' },
  permissions: rows.map((row) => ({ booking_type_id: row.id, name: `type_${row.id}`, display_name: `ניהול ${row.id}`, icon: null, is_admin: row.admin ?? null, is_admin_ict: row.ict ?? null })),
});

const ADMIN_CALLER = callerFrom(ADMIN_ME);
const SUPER_CALLER = callerFrom(SUPER_ME);
const ADMIN_CALLER_ALL = () => callerFrom({ is_super_admin: false, permissions: [1, 2, 3, 8, 10].map((id) => `admin_${id}`), user: { uuid: 'camp' } });

describe('buildMatrix for an admin', () => {
  const approver = approverAnswer([
    { id: 1, approver: true, vice: false },
    { id: 2, approver: false, vice: false },
  ]);

  it('has a row per returned domain and a column per flag - and no admin column', () => {
    const matrix = buildMatrix({ approver, permissionNames: [], caller: ADMIN_CALLER, targetUuid: 'p' });
    expect(matrix.roles).toEqual(['approver', 'vice_approver']);
    expect(matrix.rows.map((row) => row.bookingTypeId)).toEqual([1, 2]);
    expect(matrix.rows[0].cells.approver).toEqual({ value: true, lock: null });
    expect(matrix.rows[0].cells.vice_approver).toEqual({ value: false, lock: null });
  });

  it('adds the control officer column only where the server sent that flag', () => {
    const matrix = buildMatrix({ approver: approverAnswer([{ id: 8, approver: false, vice: false, control: true }, { id: 1, approver: false, vice: false }]), permissionNames: [], caller: ADMIN_CALLER, targetUuid: 'p' });
    expect(matrix.roles).toEqual(['approver', 'vice_approver', 'transportation_control_officer']);
    expect(matrix.rows.find((row) => row.bookingTypeId === 1)?.cells.transportation_control_officer).toBeUndefined();
    expect(matrix.rows.find((row) => row.bookingTypeId === 8)?.cells.transportation_control_officer?.value).toBe(true);
  });

  it('closes every cell of the admin\'s own row', () => {
    const matrix = buildMatrix({ approver, permissionNames: [], caller: ADMIN_CALLER, targetUuid: 'me' });
    expect(matrix.rows.every((row) => Object.values(row.cells).every((cell) => cell.lock === LOCK_SELF))).toBe(true);
  });

  it('does not show an admin column even if the admin answer is passed', () => {
    const matrix = buildMatrix({ approver, admin: adminAnswer([{ id: 1, admin: true }]), permissionNames: [], caller: ADMIN_CALLER, targetUuid: 'p' });
    expect(matrix.roles).not.toContain('admin');
  });
});

describe('buildMatrix for the super admin', () => {
  it('puts the camp commander column first, next to the approver columns of the server', () => {
    const matrix = buildMatrix({
      approver: approverAnswer([{ id: 1, approver: false, vice: true }]),
      admin: adminAnswer([{ id: 1, admin: true }]),
      permissionNames: [],
      caller: SUPER_CALLER,
      targetUuid: 'p',
    });
    expect(matrix.roles).toEqual(['admin', 'approver', 'vice_approver']);
    expect(matrix.rows[0].cells.admin.value).toBe(true);
  });

  it('builds the grid from the admin answer and the person\'s permissions when the server sends no approver rows', () => {
    const matrix = buildMatrix({
      approver: approverAnswer([]),
      admin: adminAnswer([
        { id: 1, admin: false },
        { id: 3, admin: false },
      ]),
      permissionNames: ['vice_approver_3', 'user_1', 'user_3'],
      caller: SUPER_CALLER,
      targetUuid: 'p',
    });
    expect(matrix.roles).toEqual(['admin', 'approver', 'vice_approver']);
    expect(matrix.rows.map((row) => row.bookingTypeId)).toEqual([1, 3]);
    expect(matrix.rows[1].cells.vice_approver.value).toBe(true);
    expect(matrix.rows[1].cells.approver.value).toBe(false);
    expect(matrix.rows[0].cells.vice_approver.value).toBe(false);
  });

  it('does not use the fallback for an admin whose answer is empty', () => {
    const matrix = buildMatrix({ approver: approverAnswer([]), admin: adminAnswer([{ id: 1, admin: false }]), permissionNames: [], caller: ADMIN_CALLER, targetUuid: 'p' });
    expect(matrix.rows).toEqual([]);
    expect(matrix.roles).toEqual([]);
  });
});

describe('edits and requests', () => {
  const approver = approverAnswer([
    { id: 1, approver: true, vice: false },
    { id: 2, approver: false, vice: false },
    { id: 3, approver: false, vice: true },
  ]);
  const matrix = buildMatrix({
    approver,
    admin: adminAnswer([
      { id: 1, admin: false },
      { id: 2, admin: false },
      { id: 3, admin: true },
    ]),
    permissionNames: [],
    caller: SUPER_CALLER,
    targetUuid: 'p',
  });

  it('has no pending change before anything is ticked', () => {
    expect(pendingChanges(matrix, {})).toEqual([]);
    expect(approverAssignments(matrix, {})).toEqual([]);
    expect(adminAssignments(matrix, {})).toEqual([]);
  });

  it('ignores an edit that puts a cell back where it was', () => {
    expect(pendingChanges(matrix, { [cellKey('vice_approver', 2)]: false })).toEqual([]);
  });

  it('sends only the changed domains, each with the final value of both flags', () => {
    const edits = { [cellKey('vice_approver', 2)]: true, [cellKey('approver', 1)]: false };
    expect(pendingChanges(matrix, edits).map((change) => `${change.role}:${change.bookingTypeId}:${change.to}`).sort()).toEqual(['approver:1:false', 'vice_approver:2:true']);
    expect(approverAssignments(matrix, edits)).toEqual([
      { booking_type_id: 1, is_approver: false, is_vice_approver: false },
      { booking_type_id: 2, is_approver: false, is_vice_approver: true },
    ]);
    expect(adminAssignments(matrix, edits)).toEqual([]);
  });

  it('keeps the unchanged flag of a changed domain at its current value', () => {
    expect(approverAssignments(matrix, { [cellKey('approver', 3)]: true })).toEqual([{ booking_type_id: 3, is_approver: true, is_vice_approver: true }]);
  });

  it('sends the camp commander changes as their own request and leaves them out of the approver request', () => {
    const edits = { [cellKey('admin', 3)]: false, [cellKey('admin', 1)]: true };
    expect(adminAssignments(matrix, edits)).toEqual([
      { booking_type_id: 1, is_admin: true },
      { booking_type_id: 3, is_admin: false },
    ]);
    expect(approverAssignments(matrix, edits)).toEqual([]);
  });

  it('adds the control officer flag where the row has one', () => {
    const withControl = buildMatrix({
      approver: approverAnswer([{ id: 8, approver: false, vice: false, control: false }]),
      permissionNames: [],
      caller: ADMIN_CALLER,
      targetUuid: 'p',
    });
    expect(approverAssignments(withControl, { [cellKey('transportation_control_officer', 8)]: true })).toEqual([]);

    const open = buildMatrix({
      approver: approverAnswer([{ id: 1, approver: false, vice: false, control: false }]),
      permissionNames: [],
      caller: ADMIN_CALLER,
      targetUuid: 'p',
    });
    expect(approverAssignments(open, { [cellKey('transportation_control_officer', 1)]: true })).toEqual([
      { booking_type_id: 1, is_approver: false, is_vice_approver: false, is_transportation_control_officer: true },
    ]);
  });

  it('never changes a locked cell', () => {
    const locked = buildMatrix({ approver, permissionNames: [], caller: ADMIN_CALLER, targetUuid: 'me' });
    const edits = { [cellKey('approver', 2)]: true };
    expect(shownValue(locked.rows[1], 'approver', edits)).toBe(false);
    expect(pendingChanges(locked, edits)).toEqual([]);
  });

  it('shows the edit for an open cell and undefined for a role the row does not have', () => {
    expect(shownValue(matrix.rows[1], 'vice_approver', { [cellKey('vice_approver', 2)]: true })).toBe(true);
    expect(shownValue(matrix.rows[1], 'transportation_control_officer', {})).toBeUndefined();
  });
});

describe('reasonError', () => {
  it('is required when permissions change', () => {
    expect(reasonError('', true)).toBe('יש לציין סיבה לשינוי ההרשאות');
    expect(reasonError('   ', true)).toBe('יש לציין סיבה לשינוי ההרשאות');
    expect(reasonError('מינוי חדש', true)).toBeNull();
  });

  it('is not needed when only the department changes', () => {
    expect(reasonError('', false)).toBeNull();
  });

  it('is at most 500 characters', () => {
    expect(reasonError('א'.repeat(500), true)).toBeNull();
    expect(reasonError('א'.repeat(501), true)).toBe('הסיבה יכולה להכיל עד 500 תווים');
  });
});

describe('barber roles', () => {
  const role_options = { approver: 3, vice_approver: 4, barber: 8 };
  const cells = (matrix, id) => Object.keys(matrix.rows.find((row) => row.bookingTypeId === id).cells).sort();

  it('gives the barber bookings the roles of the other camp domains and the barber, who is of no other', () => {
    const answer = { ...approverAnswer([{ id: 1, approver: false, vice: false }, { id: 5, approver: false, vice: true }]), role_options };
    answer.permissions[1].is_barber = false;
    const matrix = buildMatrix({ approver: answer, permissionNames: [], caller: SUPER_CALLER, targetUuid: 'p' });
    expect(matrix.roles).toEqual(['approver', 'vice_approver', 'barber']);
    expect([cells(matrix, 1), cells(matrix, 5)]).toEqual([['approver', 'vice_approver'], ['approver', 'barber', 'vice_approver']]);
    expect(approverAssignments(matrix, { [cellKey('barber', 5)]: true })).toEqual([{ booking_type_id: 5, is_approver: false, is_vice_approver: true, is_barber: true }]);
  });

  it('offers the same in the super admin fallback', () => {
    const matrix = buildMatrix({ approver: { ...approverAnswer([]), role_options }, admin: adminAnswer([{ id: 5, admin: false }, { id: 1, admin: false }]), permissionNames: ['barber_5'], caller: SUPER_CALLER, targetUuid: 'p' });
    expect([cells(matrix, 1), cells(matrix, 5)]).toEqual([['admin', 'approver', 'vice_approver'], ['admin', 'approver', 'barber', 'vice_approver']]);
    expect(matrix.rows.find((row) => row.bookingTypeId === 5).cells.barber.value).toBe(true);
  });

  it('names the role in the chips of the people list', () => {
    expect(grantChip({ role: 'barber', bookingTypeIds: [5] }, () => 'מספרה').label).toBe('ספר: מספרה');
    expect(grantsFromPermissionNames(['barber_5', 'approver_1']).map(({ role }) => role)).toEqual(['approver', 'barber']);
  });
});

describe('ביטחון מידע / תקשוב roles (roles & permissions guide)', () => {
  const guideAnswer = {
    role_options: { approver: 3, vice_approver: 4, transportation_control_officer: 6, infosec_officer: 101 },
    user: { full_name: 'x', personal_number: '1' },
    permissions: [
      { booking_type_id: 1, is_approver: false, is_vice_approver: false },
      { booking_type_id: 5, is_approver: false },
      { booking_type_id: 8, is_approver: false, is_vice_approver: false, is_transportation_control_officer: false },
      { booking_type_id: 14, is_infosec_officer: false },
      { booking_type_id: 20, is_vice_approver: false, is_user: true },
    ],
  };
  const matrix = buildMatrix({ approver: guideAnswer, permissionNames: [], caller: ADMIN_CALLER, targetUuid: 'p', controlOfficerTypes: [8] });

  it('shows every offered role as a column, in the guide order', () => {
    expect(matrix.roles).toEqual(['approver', 'vice_approver', 'transportation_control_officer', 'infosec_officer']);
  });

  it('gives a checkbox only where the row has the flag (else —)', () => {
    const cells = (id) => Object.keys(matrix.rows.find((row) => row.bookingTypeId === id).cells).sort();
    expect(cells(14)).toEqual(['infosec_officer']);
    expect(cells(20)).toEqual(['user', 'vice_approver']);
    expect(cells(5)).toEqual(['approver']);
    expect(cells(8)).toEqual(['approver', 'transportation_control_officer', 'vice_approver']);
  });

  it('sends only the flags a changed row has - no approver flag on 14-25', () => {
    const open = buildMatrix({ approver: guideAnswer, permissionNames: [], caller: SUPER_CALLER, targetUuid: 'p', controlOfficerTypes: [8] });
    expect(approverAssignments(open, { [cellKey('infosec_officer', 14)]: true, [cellKey('vice_approver', 20)]: true })).toEqual([
      { booking_type_id: 14, is_infosec_officer: true },
      { booking_type_id: 20, is_vice_approver: true },
    ]);
  });

  it('applies each role only to its own types (the super admin fallback)', () => {
    expect(roleApplies('infosec_officer', 14)).toBe(true);
    expect(roleApplies('approver', 14)).toBe(false);
    expect(roleApplies('vice_approver', 20)).toBe(true);
    expect(roleApplies('admin_ict', 20)).toBe(true);
    expect(roleApplies('approver', 20)).toBe(false);
    expect(roleApplies('infosec_officer', 20)).toBe(false);
    expect(roleApplies('admin_ict', 1)).toBe(false);
    expect(roleApplies('ict_handler', 20)).toBe(false);
    expect(roleApplies('infosec_officer', 1)).toBe(false);
    expect(['approver', 'vice_approver', 'barber'].map((role) => roleApplies(role, 5))).toEqual([true, true, true]);
    expect([1, 8, 14, 20].some((id) => roleApplies('barber', id))).toBe(false);
  });

  it('builds the super admin fallback without boxes where a role does not apply', () => {
    const fallback = buildMatrix({
      approver: { ...guideAnswer, permissions: [] },
      admin: adminAnswer([{ id: 1, admin: false }, { id: 14 }, { id: 20, ict: false }]),
      permissionNames: ['infosec_officer_14', 'vice_approver_20'],
      caller: SUPER_CALLER,
      targetUuid: 'p',
      controlOfficerTypes: [8],
    });
    const cells = (id) => fallback.rows.find((row) => row.bookingTypeId === id).cells;
    expect(Object.keys(cells(14))).toEqual(['infosec_officer']);
    expect(cells(14).infosec_officer.value).toBe(true);
    expect(Object.keys(cells(20)).sort()).toEqual(['admin_ict', 'vice_approver']);
    expect(cells(20).vice_approver.value).toBe(true);
    expect(Object.keys(cells(1)).sort()).toEqual(['admin', 'approver', 'vice_approver']);
  });
});

describe('the service desk\'s commander (admin_ict, the second commander flag)', () => {
  const ICT = [20, 21, 22, 23, 24, 25, 26];
  const deskAnswer = {
    role_options: { approver: 3, vice_approver: 4, infosec_officer: 101 },
    user: { full_name: 'x', personal_number: '1' },
    permissions: [{ booking_type_id: 1, is_approver: false, is_vice_approver: false }, { booking_type_id: 20, is_vice_approver: true, is_user: true }],
  };
  const admin = adminAnswer([{ id: 1, admin: true }, { id: 20, ict: false }]);

  it('is a column of its own for the super admin, read from is_admin_ict where a type answers it', () => {
    const matrix = buildMatrix({ approver: deskAnswer, admin, permissionNames: [], caller: SUPER_CALLER, targetUuid: 'p' });
    expect(matrix.roles).toEqual(['admin', 'admin_ict', 'approver', 'vice_approver', 'infosec_officer']);
    expect(matrix.rows.find((row) => row.bookingTypeId === 1).cells.admin.value).toBe(true);
    expect(matrix.rows.find((row) => row.bookingTypeId === 1).cells.admin_ict).toBeUndefined();
    expect(matrix.rows.find((row) => row.bookingTypeId === 20).cells.admin).toBeUndefined();
    expect(matrix.rows.find((row) => row.bookingTypeId === 20).cells.admin_ict.value).toBe(false);
  });

  it('is sent to assign-admin-role with the flag its type answers, and never to the approvers\' request', () => {
    const matrix = buildMatrix({ approver: deskAnswer, admin, permissionNames: [], caller: SUPER_CALLER, targetUuid: 'p' });
    const edits = { [cellKey('admin_ict', 20)]: true, [cellKey('vice_approver', 20)]: false, [cellKey('admin', 1)]: false };
    expect(adminAssignments(matrix, edits)).toEqual([
      { booking_type_id: 1, is_admin: false },
      { booking_type_id: 20, is_admin_ict: true },
    ]);
    expect(approverAssignments(matrix, edits)).toEqual([{ booking_type_id: 20, is_vice_approver: false }]);
  });

  it('is never offered to a camp commander or to the desk\'s commander, who appoint the desk\'s representatives only in their own domains', () => {
    const commander = callerFrom({ is_super_admin: false, permissions: ICT.map((id) => `admin_ict_${id}`), user: { uuid: 'desk' } });
    expect([...commander.administered]).toEqual(ICT);
    expect(lockReason(commander, 'p', 20)).toBeNull();
    expect(lockReason(commander, 'p', 1)).toBe(LOCK_DOMAIN);
    expect(lockReason(commander, 'desk', 20)).toBe(LOCK_SELF);
    const matrix = buildMatrix({ approver: { ...deskAnswer, permissions: [{ booking_type_id: 20, is_vice_approver: false, is_user: true }] }, admin: null, permissionNames: [], caller: commander, targetUuid: 'p' });
    expect(matrix.roles).toEqual(['approver', 'vice_approver', 'infosec_officer']);
    expect(Object.keys(matrix.rows[0].cells).sort()).toEqual(['user', 'vice_approver']);
    expect(approverAssignments(matrix, { [cellKey('vice_approver', 20)]: true })).toEqual([{ booking_type_id: 20, is_vice_approver: true }]);
  });

  it('names the desk\'s roles the desk\'s way on its domains, and the shared way elsewhere', () => {
    expect(roleLabel('vice_approver', 20)).toBe('נציג מוקד');
    expect(roleLabel('vice_approver', 1)).toBe('מש"ק תחום');
    expect(roleLabel('vice_approver')).toBe('מש"ק תחום');
    expect(roleLabel('admin_ict')).toBe('מפקד תקשוב');
    expect(grantChip({ role: 'admin_ict', bookingTypeIds: [20, 21, 22] }, typeName).label).toBe('מפקד תקשוב: 3 תחומים');
    expect(grantChip({ role: 'commander', bookingTypeIds: null }, typeName).label).toBe('מפקד מחנה / תקשוב / ביטחון מידע');
  });
});

describe('the ביטחון מידע commander (admin_infosec, role 102)', () => {
  const caller = callerFrom({ is_super_admin: false, permissions: ['admin_infosec_14', 'admin_infosec_15', 'admin_infosec_16'], user: { uuid: 'me' } });

  it('commands exactly 14, 15 and 16', () => {
    expect([...caller.administered]).toEqual([14, 15, 16]);
    expect(roleApplies('admin_infosec', 14)).toBe(true);
    expect(roleApplies('admin_infosec', 15)).toBe(true);
    expect(roleApplies('admin_infosec', 16)).toBe(true);
    expect(roleApplies('admin_infosec', 1)).toBe(false);
    expect(roleApplies('admin_infosec', 20)).toBe(false);
    expect(roleApplies('admin_infosec', 24)).toBe(false);
  });

  it('staffs its own types with every role but a commander one, and reaches no other system', () => {
    expect(lockReason(caller, 'x', 15, 'infosec_officer')).toBeNull();
    expect(lockReason(caller, 'x', 14, 'interview_coordinator')).toBeNull();
    expect(lockReason(caller, 'x', 14, 'department_security_officer')).toBeNull();
    expect(lockReason(caller, 'x', 14, REQUESTER)).toBeNull();
    expect(lockReason(caller, 'x', 14, 'admin_infosec')).toBe(LOCK_SUPER_ADMIN_ONLY);
    expect(lockReason(caller, 'x', 14, 'admin')).toBe(LOCK_SUPER_ADMIN_ONLY);
    expect(lockReason(caller, 'x', 20, 'vice_approver')).toBe(LOCK_TOPIC);
    expect(lockReason(caller, 'x', 1, 'approver')).toBe(LOCK_DOMAIN);
    expect(lockReason(caller, 'me', 15, 'infosec_officer')).toBe(LOCK_SELF);
  });

  it('is a column of the super admin only, sent to assign-admin-role under its own flag', () => {
    const matrix = buildMatrix({
      approver: { role_options: { approver: 3, vice_approver: 4 }, permissions: [] },
      admin: { role_options: { admin: 2, admin_ict: 152, admin_infosec: 102 }, permissions: [{ booking_type_id: 15, is_admin: null, is_admin_ict: null, is_admin_infosec: false }] },
      permissionNames: [],
      caller: callerFrom({ is_super_admin: true, permissions: [], user: { uuid: 'root' } }),
      targetUuid: 'p',
    });
    expect(matrix.roles).toContain('admin_infosec');
    expect(matrix.rows[0].cells.admin_infosec).toEqual({ value: false, lock: null });
    expect(matrix.rows[0].cells.admin).toBeUndefined();
    expect(adminAssignments(matrix, { [cellKey('admin_infosec', 15)]: true })).toEqual([{ booking_type_id: 15, is_admin_infosec: true }]);
    expect(approverAssignments(matrix, { [cellKey('admin_infosec', 15)]: true })).toEqual([]);
  });

  it('is named on a person\'s chips and in the route of the clearance grant', () => {
    expect(roleLabel('admin_infosec')).toBe('מפקד ביטחון מידע');
    expect(roleLabel('admin_infosec', 14)).toBe('מפקד ביטחון מידע');
    expect(grantChip({ role: 'admin_infosec', bookingTypeIds: [14, 15, 16] }, typeName).label).toBe('מפקד ביטחון מידע: 3 תחומים');
  });
});

describe('the clearance grant\'s roles (lib/routeTypes)', () => {
  const answer = {
    role_options: { approver: 3, vice_approver: 4, infosec_officer: 101, department_security_officer: 103, interview_coordinator: 104 },
    user: { full_name: 'x', personal_number: '1' },
    permissions: [{ booking_type_id: 14, is_infosec_officer: false, is_department_security_officer: true, is_interview_coordinator: false }],
  };

  it('applies exactly the route\'s three roles to the type, and none of them elsewhere', () => {
    expect(roleApplies('department_security_officer', 14)).toBe(true);
    expect(roleApplies('interview_coordinator', 14)).toBe(true);
    expect(roleApplies('infosec_officer', 14)).toBe(true);
    expect(roleApplies('approver', 14)).toBe(false);
    expect(roleApplies('interview_coordinator', 15)).toBe(false);
    expect(roleApplies('department_security_officer', 1)).toBe(false);
  });

  it('reads the three flags of the type-14 row and sends all three back on a change', () => {
    const matrix = buildMatrix({ approver: answer, permissionNames: [], caller: SUPER_CALLER, targetUuid: 'p' });
    expect(matrix.roles).toEqual(['approver', 'vice_approver', 'infosec_officer', 'interview_coordinator', 'department_security_officer']);
    expect(Object.keys(matrix.rows[0].cells).sort()).toEqual(['department_security_officer', 'infosec_officer', 'interview_coordinator']);
    expect(approverAssignments(matrix, { [cellKey('interview_coordinator', 14)]: true, [cellKey('department_security_officer', 14)]: false })).toEqual([
      { booking_type_id: 14, is_infosec_officer: false, is_interview_coordinator: true, is_department_security_officer: false },
    ]);
  });

  it('builds the super admin fallback with the three roles when the server sends no row', () => {
    const fallback = buildMatrix({ approver: { ...answer, permissions: [] }, admin: adminAnswer([{ id: 14 }]), permissionNames: ['interview_coordinator_14'], caller: SUPER_CALLER, targetUuid: 'p' });
    const cells = fallback.rows.find((row) => row.bookingTypeId === 14).cells;
    expect(Object.keys(cells).sort()).toEqual(['department_security_officer', 'infosec_officer', 'interview_coordinator']);
    expect(cells.interview_coordinator.value).toBe(true);
    expect(cells.infosec_officer.value).toBe(false);
  });

  it('names the new roles on a person\'s chips', () => {
    expect(grantChip({ role: 'department_security_officer', bookingTypeIds: [14] }, typeName).label).toBe('קב"ט מחלקתי: תחום 14');
    expect(grantChip({ role: 'interview_coordinator', bookingTypeIds: [14] }, typeName).label).toBe('מתאם תחקיר: תחום 14');
  });
});

describe('the ICT desk commander (is_admin_ict, assign-admin-role)', () => {
  it('sends a changed ICT commander flag on its own, and the camp flag beside it when both change', () => {
    const matrix = { roles: ['admin', 'admin_ict'], rows: [
      { bookingTypeId: 1, cells: { admin: { value: false, lock: null } } },
      { bookingTypeId: 21, cells: { admin_ict: { value: false, lock: null } } },
    ] };
    expect(adminAssignments(matrix, { 'admin_ict:21': true })).toEqual([{ booking_type_id: 21, is_admin_ict: true }]);
    expect(adminAssignments(matrix, { 'admin_ict:21': true, 'admin:1': true })).toEqual([{ booking_type_id: 1, is_admin: true }, { booking_type_id: 21, is_admin_ict: true }]);
  });
});

describe('the departments a רמ"ד תו"ב must have (department_required_flags)', () => {
  const officerRow = (flags) => ({ bookingTypeId: 8, cells: Object.fromEntries(Object.entries(flags).map(([role, value]) => [role, { value, lock: null }])) });

  it('reads the roles from the server answer, stripping the is_ prefix', () => {
    expect([...departmentRequiredRoles({ department_required_flags: ['is_transportation_control_officer'] })]).toEqual(['transportation_control_officer']);
  });

  it('falls back to the three רמ"ד תו"ב roles against a server that does not send the field', () => {
    expect([...departmentRequiredRoles(undefined)].sort()).toEqual(['control_officer', 'out_unit_food_control_officer', 'transportation_control_officer']);
    expect([...departmentRequiredRoles({})].sort()).toEqual(['control_officer', 'out_unit_food_control_officer', 'transportation_control_officer']);
  });

  it('answers nothing is required when the server sends an empty list', () => {
    const matrix = { roles: ['transportation_control_officer'], rows: [officerRow({ transportation_control_officer: true })] };
    expect(needsDepartment(matrix, {}, departmentRequiredRoles({ department_required_flags: [] }))).toBe(false);
  });

  const required = departmentRequiredRoles(undefined);

  it('is needed while the person holds the role, whether it is their current value or the pending edit', () => {
    const held = { roles: ['transportation_control_officer'], rows: [officerRow({ transportation_control_officer: true, approver: false })] };
    expect(needsDepartment(held, {}, required)).toBe(true);
    expect(needsDepartment(held, { [cellKey('transportation_control_officer', 8)]: false }, required)).toBe(false);

    const free = { roles: ['transportation_control_officer'], rows: [officerRow({ transportation_control_officer: false, approver: true })] };
    expect(needsDepartment(free, {}, required)).toBe(false);
    expect(needsDepartment(free, { [cellKey('transportation_control_officer', 8)]: true }, required)).toBe(true);
  });

  it('is not needed for any other role', () => {
    const matrix = { roles: ['approver', 'vice_approver'], rows: [officerRow({ approver: true, vice_approver: true })] };
    expect(needsDepartment(matrix, {}, required)).toBe(false);
  });

  it('names the רמ"ד תו"ב holders of a people row by their grants', () => {
    expect(holdsControlOfficer([{ role: 'transportation_control_officer', bookingTypeIds: [8] }])).toBe(true);
    expect(holdsControlOfficer([{ role: 'out_unit_food_control_officer', bookingTypeIds: [10] }])).toBe(true);
    expect(holdsControlOfficer([{ role: 'control_officer', bookingTypeIds: [1] }])).toBe(true);
    expect(holdsControlOfficer([{ role: 'approver', bookingTypeIds: [8] }, { role: 'user', bookingTypeIds: [1] }])).toBe(false);
    expect(holdsControlOfficer([])).toBe(false);
  });

  it('binds each רמ"ד תו"ב role to its own type: shipments 8, out-unit food 10', () => {
    expect(roleApplies('transportation_control_officer', 8)).toBe(true);
    expect(roleApplies('transportation_control_officer', 10)).toBe(false);
    expect(roleApplies('out_unit_food_control_officer', 10)).toBe(true);
    expect(roleApplies('out_unit_food_control_officer', 11)).toBe(false);
  });

  it('binds the רמ"ד תו"ב who only looks to the other seven camp types', () => {
    const everyType = [1, 2, 3, 4, 5, 8, 10, 11, 13, 14, 15, 16, 20, 26];
    expect(everyType.filter((id) => roleApplies('control_officer', id))).toEqual([1, 2, 3, 4, 5, 11, 13]);
  });
});

describe('the רמ"ד תו"ב who only looks (control_officer, on the types without a station of theirs)', () => {
  const answer = {
    role_options: { approver: 3, vice_approver: 4, transportation_control_officer: 6, out_unit_food_control_officer: 7, control_officer: 9 },
    department_required_flags: ['is_transportation_control_officer', 'is_out_unit_food_control_officer', 'is_control_officer'],
    permissions: [
      { booking_type_id: 1, is_approver: true, is_vice_approver: false, is_control_officer: true, is_user: true },
      { booking_type_id: 2, is_approver: false, is_vice_approver: false, is_control_officer: false, is_user: false },
      { booking_type_id: 8, is_approver: false, is_vice_approver: false, is_transportation_control_officer: false, is_user: true },
    ],
  };
  const matrix = buildMatrix({ approver: answer, permissionNames: [], caller: ADMIN_CALLER_ALL(), targetUuid: 'p', controlOfficerTypes: [8, 10] });
  const row = (id) => matrix.rows.find((one) => one.bookingTypeId === id);

  it('is offered on types that have no רמ"ד תו"ב station, where the other two roles never are', () => {
    expect(matrix.roles).toEqual(['approver', 'vice_approver', 'transportation_control_officer', 'out_unit_food_control_officer', 'control_officer']);
    expect(row(2).cells.control_officer).toEqual({ value: false, lock: null });
    expect(row(8).cells.control_officer).toBeUndefined();
    const stray = buildMatrix({ approver: { ...answer, permissions: [{ booking_type_id: 1, is_approver: false, is_transportation_control_officer: false, is_control_officer: false }] }, permissionNames: [], caller: ADMIN_CALLER_ALL(), targetUuid: 'p', controlOfficerTypes: [8, 10] });
    expect(Object.keys(stray.rows[0].cells)).toEqual(['approver', 'control_officer']);
  });

  it('is sent beside the other flags of its type, and asks for a department', () => {
    const edits = withRowRoles({}, row(2), ['control_officer']);
    expect(approverAssignments(matrix, edits)).toEqual([{ booking_type_id: 2, is_approver: false, is_vice_approver: false, is_control_officer: true }]);
    expect(needsDepartment(matrix, {}, departmentRequiredRoles(answer))).toBe(true);
    const without = withRowRoles({}, row(1), ['approver']);
    expect(needsDepartment(matrix, without, departmentRequiredRoles(answer))).toBe(false);
    expect(needsDepartment(matrix, { ...without, ...edits }, departmentRequiredRoles(answer))).toBe(true);
  });

  it('may stand next to another role of the same type: both are named, each is taken off by itself, a third replaces both', () => {
    const held = heldRoles(row(1), matrix.roles, {});
    expect(held).toEqual(['approver', 'control_officer']);
    expect(rolesAfterPress(held, 'control_officer')).toEqual(['approver']);
    expect(rolesAfterPress(held, 'approver')).toEqual(['control_officer']);
    expect(rolesAfterPress(held, 'vice_approver')).toEqual(['vice_approver']);
    expect(rolesAfterPress([], 'approver')).toEqual(['approver']);
    expect(rolesAfterPress(['approver'], 'approver')).toEqual([]);
    const only = withRowRoles({}, row(1), rolesAfterPress(held, 'control_officer'));
    expect(approverAssignments(matrix, only)).toEqual([{ booking_type_id: 1, is_approver: true, is_vice_approver: false, is_control_officer: false }]);
  });

  it('leaves the right to open requests, the other types and the locked roles as they are when a role is chosen', () => {
    const edits = withRowRoles({ 'approver:2': true }, row(1), ['vice_approver']);
    expect(edits).toEqual({ 'approver:2': true, 'approver:1': false, 'vice_approver:1': true, 'control_officer:1': false });
    const locked = { bookingTypeId: 3, cells: { approver: { value: false, lock: null }, admin: { value: true, lock: LOCK_SUPER_ADMIN_ONLY } } };
    expect(withRowRoles({}, locked, ['approver'])).toEqual({ 'approver:3': true });
  });

  it('says that they only look, and only where they do', () => {
    expect(roleTip('control_officer', 1)).toContain('לצפייה בלבד');
    expect([roleTip('control_officer', 8), roleTip('control_officer', 10), roleTip('approver', 1), roleTip('transportation_control_officer', 8)]).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('is one chip with the other two in the lists, since the three share a name', () => {
    const grants = grantsFromPermissionNames(['approver_3', 'transportation_control_officer_8', 'out_unit_food_control_officer_10', 'control_officer_1', 'control_officer_13', 'user_1']);
    expect(grants.map((grant) => grant.role)).toEqual(['approver', 'transportation_control_officer', 'out_unit_food_control_officer', 'control_officer', 'user']);
    const shown = grantsByLabel(grants);
    expect(shown.map((grant) => [grant.role, grant.bookingTypeIds])).toEqual([['approver', [3]], ['transportation_control_officer', [1, 8, 10, 13]], ['user', [1]]]);
    expect(grantChip(shown[1], typeName)).toEqual({ label: 'רמ"ד תו"ב: 4 תחומים', title: 'רמ"ד תו"ב: תחום 1, תחום 8, תחום 10, תחום 13' });
    expect(grantsByLabel([{ role: 'commander', bookingTypeIds: null }])).toEqual([{ role: 'commander', bookingTypeIds: null }]);
    expect(grants[1].bookingTypeIds).toEqual([8]);
  });
});

describe('the ICT commander assigns the desk on their ICT types', () => {
  const caller = callerFrom({ is_super_admin: false, permissions: ['admin_ict_21'], user: { uuid: 'me' } });
  it('unlocks מש"ק תחום on their ICT type, not the commander role, other ICT types or ביטחון מידע', () => {
    expect(lockReason(caller, 'x', 21, 'vice_approver')).toBeNull();
    expect(lockReason(caller, 'x', 21, 'admin_ict')).not.toBeNull();
    expect(lockReason(caller, 'x', 22, 'vice_approver')).not.toBeNull();
    expect(lockReason(caller, 'x', 15, 'infosec_officer')).not.toBeNull();
    expect(lockReason(caller, 'me', 21, 'vice_approver')).not.toBeNull();
  });
});

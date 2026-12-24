import { describe, expect, it } from 'vitest';

import { inSeveralUnits, needsUnitList, rolesAnywhere, unitAccess, userRoles } from './userRoles';

describe('userRoles', () => {
  it('uses scoped permissions instead of real account roles during view-as', () => {
    expect(userRoles({
      is_super_admin: false,
      roles: ['super_admin', 'admin'],
      permissions: ['vice_approver_1'],
      view_as: { role: 'vice_approver', types: [1] },
    })).toEqual([{ label: 'מש"ק תחום', typeIds: [1] }]);
  });

  it('puts the highest role first and counts the two רמ"ד תו"ב roles as one, with both categories', () => {
    const me = {
      is_super_admin: false,
      roles: ['transportation_control_officer', 'out_unit_food_control_officer', 'admin', 'user'],
      permissions: ['transportation_control_officer_8', 'out_unit_food_control_officer_10', 'admin_1', 'admin_2', 'user_1'],
    };
    expect(userRoles(me)).toEqual([
      { label: 'מפקד מחנה', typeIds: [1, 2] },
      { label: 'רמ"ד תו"ב', typeIds: [8, 10] },
    ]);
  });

  it('gives the super admin their one role', () => {
    expect(userRoles({ is_super_admin: true, roles: ['super_admin'], permissions: [] })).toEqual([{ label: 'מנהל מערכת', typeIds: [] }]);
  });
});

describe('unitAccess', () => {
  const user = { unit_id: 1, unit_name: 'א', department_id: 5, department_name: 'רכב' };
  const other = (unit_id, unit_name, permissions, more = {}) => ({ unit_id, unit_name, department_id: null, department_name: null, permissions, ...more });

  it('lists the own unit first, then the others by name with their department', () => {
    const units = unitAccess({
      user, roles: ['approver'], permissions: ['approver_1'],
      unit_roles: [other(3, 'ג', ['admin_2'], { department_id: 9, department_name: 'לוגיסטיקה' }), other(2, 'ב', ['vice_approver_1', 'vice_approver_2'])],
    });
    expect(units.map((unit) => [unit.unitName, unit.own, unit.department?.name ?? null])).toEqual([['א', true, null], ['ב', false, null], ['ג', false, 'לוגיסטיקה']]);
    expect(units[1].roles).toEqual([{ label: 'מש"ק תחום', typeIds: [1, 2] }]);
    expect(inSeveralUnits(units)).toBe(true);
  });

  it('keeps roles given apart in the own unit apart, and still one unit', () => {
    const units = unitAccess({ user, permissions: ['approver_1'], unit_roles: [other(1, 'א', ['admin_2'])] });
    expect(units.map((unit) => [unit.own, unit.separate])).toEqual([[true, false], [true, true]]);
    expect(inSeveralUnits(units)).toBe(false);
  });

  it('does not list the own unit as without a role when its only roles were given apart', () => {
    expect(unitAccess({ user, permissions: [], unit_roles: [other(1, 'א', ['admin_2'])] })).toHaveLength(1);
  });

  it('shows the own unit without a role when all roles are elsewhere', () => {
    const units = unitAccess({ user, permissions: ['user_1'], unit_roles: [other(2, 'ב', ['admin_2'])] });
    expect(units[0]).toMatchObject({ own: true, roles: [] });
    expect(inSeveralUnits(units)).toBe(true);
  });

  it('marks the own department only for a control officer with no higher role in the type', () => {
    const limit = (permissions) => unitAccess({ user, permissions })[0].department;
    expect(limit(['transportation_control_officer_8'])).toEqual({ name: 'רכב', typeIds: null });
    expect(limit(['transportation_control_officer_8', 'approver_1'])).toEqual({ name: 'רכב', typeIds: [8] });
    expect(limit(['transportation_control_officer_8', 'approver_8'])).toBe(null);
  });

  it('says a control officer without a department is limited too, not unlimited', () => {
    const own = (permissions, more) => unitAccess({ user: { ...user, department_id: null, department_name: null }, permissions, ...more })[0];
    expect(own(['transportation_control_officer_8'])).toMatchObject({ department: null, noDepartment: { typeIds: null } });
    expect(own(['transportation_control_officer_8', 'approver_1']).noDepartment).toEqual({ typeIds: [8] });
    expect(own(['approver_8', 'transportation_control_officer_8']).noDepartment).toBe(null);
    expect(own(['transportation_control_officer_8'], { view_as: { role: 'transportation_control_officer', types: [8] } }).noDepartment).toBe(null);
  });

  it('needs the list by unit once a merged one would hide something, also within one unit', () => {
    const needs = (me) => needsUnitList(unitAccess({ user, ...me }));
    expect(needs({ permissions: ['approver_1'] })).toBe(false);
    expect(needs({ permissions: ['approver_1'], unit_roles: [other(1, 'א', ['admin_2'])] })).toBe(true);
    expect(needs({ permissions: ['transportation_control_officer_8'] })).toBe(true);
    expect(needs({ permissions: ['approver_1'], unit_roles: [other(2, 'ב', ['admin_2'])] })).toBe(true);
    expect(needs({ is_super_admin: true })).toBe(false);
  });

  it('has no units for a super admin, and only the viewed role during view-as', () => {
    expect(unitAccess({ is_super_admin: true, user })).toEqual([]);
    const units = unitAccess({ user, roles: ['admin'], permissions: ['vice_approver_1'], unit_roles: [], view_as: { role: 'vice_approver', types: [1] } });
    expect(units).toHaveLength(1);
    expect(units[0].roles).toEqual([{ label: 'מש"ק תחום', typeIds: [1] }]);
  });

  it('merges the roles of all units into one list', () => {
    expect(rolesAnywhere({ permissions: ['approver_1'], all_permissions: ['approver_1', 'admin_2'] }).map((role) => role.label)).toEqual(['מפקד מחנה', 'מפקד תחום']);
  });
});

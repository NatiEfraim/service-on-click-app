import { describe, expect, it } from 'vitest';

import { userRoles } from './userRoles';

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

  it('counts the רמ"ד תו"ב who only looks as the same one role', () => {
    const me = { is_super_admin: false, roles: ['control_officer', 'transportation_control_officer', 'vice_approver'], permissions: ['control_officer_1', 'control_officer_2', 'transportation_control_officer_8', 'vice_approver_3'] };
    expect(userRoles(me)).toEqual([
      { label: 'רמ"ד תו"ב', typeIds: [1, 2, 8] },
      { label: 'מש"ק תחום', typeIds: [3] },
    ]);
  });

  it('puts the barber under the vice approver', () => {
    expect(userRoles({ is_super_admin: false, roles: ['barber', 'vice_approver', 'user'], permissions: ['barber_5', 'vice_approver_5', 'user_5'] })).toEqual([
      { label: 'מש"ק תחום', typeIds: [5] },
      { label: 'ספר', typeIds: [5] },
    ]);
  });

  it('gives the super admin their one role', () => {
    expect(userRoles({ is_super_admin: true, roles: ['super_admin'], permissions: [] })).toEqual([{ label: 'מנהל מערכת', typeIds: [] }]);
  });
});

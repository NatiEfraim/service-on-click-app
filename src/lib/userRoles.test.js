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

  it('gives the super admin their one role', () => {
    expect(userRoles({ is_super_admin: true, roles: ['super_admin'], permissions: [] })).toEqual([{ label: 'מנהל מערכת', typeIds: [] }]);
  });
});

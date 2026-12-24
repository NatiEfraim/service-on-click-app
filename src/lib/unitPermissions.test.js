import { describe, expect, it } from 'vitest';
import { canOpenDomains } from './nav';
import { administersForm, dashboardRole, editsSharedFiles, commandedUnitIds, givesRolesElsewhere, permissionsIn, settingsPermissions, settingsTypeIds, settingsUnits, typesIn } from './unitPermissions';

const role = (unit_id, permissions, department_id = null) => ({ unit_id, permissions, department_id });
const person = (over = {}) => ({ user: { unit_id: 1 }, permissions: [], unit_roles: [], capabilities: {}, ...over });

describe('givesRolesElsewhere', () => {
  it.each(['admin_5', 'admin_ict_20', 'admin_infosec_15'])('opens the unit list to a commander of another unit (%s)', (permission) => {
    expect(givesRolesElsewhere(person({ unit_roles: [role(2, [permission])] }), 1)).toBe(true);
  });

  it('stays closed without a command in another unit', () => {
    expect(givesRolesElsewhere(person({ permissions: ['admin_5'] }), 1)).toBe(false);
    expect(givesRolesElsewhere(person({ unit_roles: [role(1, ['admin_5']), role(2, ['approver_5'])] }), 1)).toBe(false);
    expect(givesRolesElsewhere(person({ view_as: 'admin', unit_roles: [role(2, ['admin_5'])] }), 1)).toBe(false);
    expect(givesRolesElsewhere(person({ is_super_admin: true }), 2)).toBe(true);
  });

  it('is for the people of the own unit: those of the commanded unit get their roles in it', () => {
    const me = person({ unit_roles: [role(2, ['admin_5']), role(3, ['approver_5'])] });
    expect(givesRolesElsewhere(me, 2)).toBe(false);
    expect(commandedUnitIds(me)).toEqual([2]);
  });
});

describe('dashboardRole', () => {
  // commander at home, handler in unit 2, approver in unit 3
  const mixed = person({ is_admin: true, permissions: ['admin_3'], unit_roles: [role(2, ['vice_approver_3']), role(3, ['approver_3'])] });

  it('follows the units on view', () => {
    const view = (units) => { const { manager, handler } = dashboardRole(mixed, units); return [manager, handler]; };
    expect(view(null)).toEqual([true, false]);
    expect(view([1, 2])).toEqual([true, false]);
    expect(view([2])).toEqual([false, true]);
    expect(view([3])).toEqual([false, false]);
    expect(view([2, 3])).toEqual([false, false]);
  });

  it('counts a command given in another unit', () => {
    const me = person({ permissions: ['vice_approver_3'], unit_roles: [role(2, ['admin_3'])] });
    expect([dashboardRole(me, null).manager, dashboardRole(me, [2]).manager, dashboardRole(me, [1]).manager]).toEqual([true, true, false]);
  });

  it('gives a control officer of one unit no other unit\'s roles', () => {
    const me = person({ permissions: ['vice_approver_8'], unit_roles: [role(2, ['transportation_control_officer_8'])] });
    expect(permissionsIn(me, [2])).toEqual(['transportation_control_officer_8']);
    expect(permissionsIn(me, null)).toEqual(['vice_approver_8', 'transportation_control_officer_8']);
  });
});

describe('settings by unit', () => {
  it('opens the types led in each unit, and none for a role limited to a department', () => {
    const me = person({ permissions: ['approver_2'], commanded_booking_types: [], unit_roles: [role(2, ['admin_3', 'vice_approver_8', 'vice_approver_20']), role(3, ['admin_3'], 7), role(4, ['transportation_control_officer_8'])] });
    expect([1, 2, 3, 4].map((id) => settingsTypeIds(me, id))).toEqual([[2], [3, 8], [], []]);
    expect(settingsUnits(me, [1, 2, 3, 4].map((id) => ({ id }))).map((unit) => unit.id)).toEqual([1, 2]);
    expect(settingsPermissions(me, 3)).toEqual([]);
  });

  it('does not take a route type owned in another unit for the own unit\'s', () => {
    const me = person({ route_owner_booking_types: [14, 20], permissions: ['infosec_officer_14'], unit_roles: [role(2, ['admin_ict_20'])] });
    expect([settingsTypeIds(me, 1), settingsTypeIds(me, 2)]).toEqual([[14], [20]]);
  });

  it('lets somebody who leads only in another unit into the service domains', () => {
    expect(canOpenDomains(person({ unit_roles: [role(2, ['approver_3'])] }))).toBe(true);
    expect(canOpenDomains(person({ unit_roles: [role(2, ['approver_3'], 7)] }))).toBe(false);
  });

  it('opens a form to its commander or infosec officer in that unit, and the shared files by an own-unit role alone', () => {
    const me = person({ permissions: ['infosec_officer_14'], unit_roles: [role(2, ['admin_ict_20', 'approver_14']), role(3, ['admin_ict_20'], 7)] });
    expect([administersForm(me, 1, 14), administersForm(me, 2, 14), administersForm(me, 2, 20), administersForm(me, 1, 20), administersForm(me, 3, 20)]).toEqual([true, false, true, false, false]);
    expect([editsSharedFiles(me, 14), editsSharedFiles(me, 20), editsSharedFiles(person({ is_super_admin: true }), 20)]).toEqual([true, false, true]);
  });

  it('knows the types held in the chosen units; no choice and a super admin limit nothing', () => {
    const me = person({ permissions: ['admin_3', 'approver_3'], unit_roles: [role(2, ['approver_8'])] });
    expect([typesIn(me, [1]), typesIn(me, [2]), typesIn(me, null), typesIn({ ...me, is_super_admin: true }, [2])]).toEqual([[3], [8], null, null]);
  });
});

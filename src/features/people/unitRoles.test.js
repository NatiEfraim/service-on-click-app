import { describe, expect, it } from 'vitest';
import { DEPARTMENT_REQUIRED, pendingChanges } from './permissions';
import { buildUnitMatrix, chosenRoles, INVALID_GRANT, otherUnitChoices, DEPARTMENT_LOCKED, DEPARTMENT_GONE, DEPARTMENT_GONE_NO_OTHER, DEPARTMENT_GONE_OR_WHOLE_UNIT, separateOwnRoles, unitDepartment, unitRoleChips, unitRolesOf, withoutRoles } from './unitRoles';

const unit = (id, in_system = true) => ({ id, name: `u${id}`, in_system, departments: [] });

describe('otherUnitChoices', () => {
  it('drops the own unit and lists held units first, not created ones last', () => {
    const choices = otherUnitChoices([unit(1), unit(2), unit(3, false), unit(4)], [{ unit_id: 4 }], 1);
    expect(choices.map((choice) => [choice.id, choice.holds])).toEqual([[4, true], [2, false], [3, false]]);
  });

  it('keeps a held unit the options no longer list', () => {
    const choices = otherUnitChoices([unit(2)], [{ unit_id: 9, unit_name: 'ישנה', in_system: false }], 1);
    expect(choices[0]).toMatchObject({ id: 9, name: 'ישנה', holds: true });
  });

  it('names such a unit by the site name when the catalog has it', () => {
    const held = [{ unit_id: 9, unit_name: 'חט"ל 99', in_system: true }];
    const nameWith = (catalogUnits) => otherUnitChoices([unit(2)], held, 1, catalogUnits)[0].name;
    expect(nameWith([{ id: 9, name: 'חט"ל', vatican_name: 'חט"ל 99' }])).toBe('חט"ל');
    expect(nameWith([{ id: 3, name: 'אחרת' }])).toBe('חט"ל 99');
  });
});

describe('unit matrix', () => {
  const types = [{ id: 3, roles: ['approver', 'admin'] }];

  it('offers only the listed roles and saves one per booking type', () => {
    const matrix = buildUnitMatrix(types, { roles: [{ booking_type_id: 3, role: 'approver', is_valid: true }] });
    expect(matrix.roles).toEqual(['admin', 'approver']);
    expect(chosenRoles(matrix, {})).toEqual({ roles: [{ booking_type_id: 3, role: 'approver' }], invalid: false });
    expect(chosenRoles(matrix, { 'approver:3': false, 'admin:3': true }).roles).toEqual([{ booking_type_id: 3, role: 'admin' }]);
  });

  it('shows an invalid grant until it is removed', () => {
    const matrix = buildUnitMatrix(types, { roles: [{ booking_type_id: 7, role: 'vice_approver', role_label: 'סגן', is_valid: false }] });
    const row = matrix.rows.find((entry) => entry.bookingTypeId === 7);
    expect(row.cells.vice_approver).toMatchObject({ value: true, invalid: INVALID_GRANT, label: 'סגן' });
    expect(chosenRoles(matrix, {}).invalid).toBe(true);
    expect(chosenRoles(matrix, { 'vice_approver:7': false })).toEqual({ roles: [], invalid: false });
  });
});

describe('withoutRoles', () => {
  it('takes every held role off, an invalid one included, so nothing is left to save', () => {
    const matrix = buildUnitMatrix([{ id: 3, roles: ['approver', 'admin'] }], { roles: [{ booking_type_id: 3, role: 'approver' }, { booking_type_id: 7, role: null, is_valid: false }] });
    expect(chosenRoles(matrix, withoutRoles(matrix))).toEqual({ roles: [], invalid: false });
    expect(pendingChanges(matrix, withoutRoles(matrix))).toHaveLength(2);
  });
});

describe('unitDepartment', () => {
  const departments = [{ id: 5, name: 'רכב' }, { id: 6, name: 'מזון' }];
  const limit = (over) => unitDepartment({ placement: { department_id: 5, department_name: 'רכב' }, departments, picked: undefined, officer: false, hasRoles: true, ...over });

  it('shows and keeps a saved limit without an officer role', () => {
    expect(limit()).toMatchObject({ shown: true, id: 5, changed: false, wholeUnit: false, problem: null });
  });

  it('never drops a limit whose department is gone: it blocks the save until another is picked or it is cleared', () => {
    const placement = { department_id: 9, department_name: 'ישנה' };
    expect(limit({ placement })).toMatchObject({ id: 9, changed: false, problem: DEPARTMENT_GONE, outside: { id: 9, name: 'ישנה' } });
    expect(limit({ placement, departments: [] })).toMatchObject({ id: 9, problem: DEPARTMENT_GONE_OR_WHOLE_UNIT });
    expect(limit({ placement, departments: [], officer: true })).toMatchObject({ id: 9, problem: DEPARTMENT_GONE_NO_OTHER });
    expect(limit({ placement, picked: 6 })).toMatchObject({ id: 6, changed: true, problem: null });
    expect(limit({ placement, picked: null })).toMatchObject({ id: null, wholeUnit: true, problem: null });
  });

  it('clears to the whole unit as a change, but not with an officer role', () => {
    expect(limit({ picked: null })).toMatchObject({ id: null, changed: true, wholeUnit: true, problem: null });
    expect(limit({ picked: null, officer: true })).toMatchObject({ wholeUnit: false, problem: DEPARTMENT_REQUIRED });
  });

  it('says when an officer role narrows roles that covered the whole unit, and forgets the pick once it is gone', () => {
    const placement = { department_id: null };
    expect(limit({ placement, officer: true, picked: 6 })).toMatchObject({ id: 6, narrows: true, problem: null });
    expect(limit({ placement: null, officer: true })).toMatchObject({ narrows: false, problem: DEPARTMENT_REQUIRED });
    expect(limit({ placement, picked: 6 })).toMatchObject({ shown: false, id: null, changed: false, narrows: false });
  });

  it('holds a commander of one department to it', () => {
    expect(limit({ placement: null, only: 5 })).toMatchObject({ shown: true, id: 5, locked: true, changed: false, problem: null });
    expect(limit({ only: 5 })).toMatchObject({ id: 5, locked: true, changed: false, problem: null });
  });

  it('cannot change a limit shared with roles the caller does not command', () => {
    const whole = { department_id: null, has_other_roles: true };
    expect(limit({ placement: { department_id: 5, has_other_roles: true }, picked: 6 })).toMatchObject({ id: 5, locked: true, changed: false });
    expect(limit({ placement: whole })).toMatchObject({ shown: false, id: null });
    expect(limit({ placement: whole, officer: true, picked: 6 })).toMatchObject({ id: null, narrows: false, problem: DEPARTMENT_LOCKED });
  });

  it('has nothing to ask when no role is left', () => {
    expect(limit({ hasRoles: false, picked: 6 })).toMatchObject({ shown: false, changed: false, problem: null });
  });
});

describe('separateOwnRoles', () => {
  it('finds only the roles given apart in the own unit', () => {
    const own = { unit_id: 1, is_own_unit: true, roles: [] };
    expect(separateOwnRoles([{ unit_id: 2, is_own_unit: false }, own])).toBe(own);
    expect(separateOwnRoles([{ unit_id: 2, is_own_unit: false }])).toBeNull();
    expect(separateOwnRoles(undefined)).toBeNull();
  });
});

describe('the unit roles of a list row', () => {
  const row = {
    unit_id: 1,
    unit_roles: [
      { unit_id: 9, unit_name: 'חטל', department_name: 'רכב', roles: [{ booking_type_id: 8, role: 'approver' }, { booking_type_id: 3, role: 'approver' }, { booking_type_id: 3, role: 'admin' }] },
      { unit_id: 1, unit_name: 'בית', department_name: null, roles: [{ booking_type_id: 3, role: null }] },
      { unit_id: 4, unit_name: 'ריקה', roles: [] },
    ],
  };

  it('groups them by unit and role, the own unit first, without empty units', () => {
    const units = unitRolesOf(row);
    expect(units.map((unit) => [unit.unitId, unit.own])).toEqual([[1, true], [9, false]]);
    expect(units[1].grants).toEqual([{ role: 'admin', bookingTypeIds: [3] }, { role: 'approver', bookingTypeIds: [3, 8] }]);
    expect(unitRolesOf({ unit_id: 1 })).toEqual([]);
  });

  it('names the unit on every chip and marks those of other units', () => {
    const chips = unitRoleChips(unitRolesOf(row), (id) => `ת${id}`);
    expect(chips.map((chip) => [chip.key, chip.elsewhere])).toEqual([['unit:1:unknown', false], ['unit:9:admin', true], ['unit:9:approver', true]]);
    expect(chips[0].label).toMatch(/^ניתן בנפרד · /);
    expect(chips[2].label).toMatch(/^חטל · .*ת3, ת8$/);
    expect(chips[2].unit).toBe('חטל, מחלקה רכב');
  });
});

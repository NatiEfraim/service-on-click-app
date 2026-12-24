import { describe, expect, it } from 'vitest';
import { buildUnitMatrix, chosenRoles, INVALID_GRANT, otherUnitChoices } from './unitRoles';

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

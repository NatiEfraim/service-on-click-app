import { describe, expect, it } from 'vitest';
import { DEPARTMENT_MUST_BE_SHARED } from './permissions';
import { NO_DEPARTMENTS_YET, ownUnitDepartments } from './userDepartment';

const catalog = {
  departments: [
    { id: 1, unit_id: 7, name: 'משקים ומטה', is_shared: true, is_active: true },
    { id: 9, unit_id: 7, name: 'לוגיסטיקה', is_shared: false, is_active: true },
    { id: 10, unit_id: 7, name: 'סגורה', is_shared: false, is_active: false },
    { id: 20, unit_id: 8, name: 'של יחידה אחרת', is_shared: false, is_active: true },
  ],
};

describe('ownUnitDepartments', () => {
  it('offers the active departments of the person’s own unit', () => {
    const choice = ownUnitDepartments({ unit_id: 7, permissions: [{ name: 'user_1' }] }, catalog, '');
    expect(choice.options.map((department) => department.id)).toEqual([1, 9]);
    expect(choice.mustHave).toBe(false);
    expect(choice.hint).toBeUndefined();
  });

  it('locks the select with the message when the unit has no department yet', () => {
    expect(ownUnitDepartments({ unit_id: 99, permissions: [] }, catalog, '')).toEqual({ options: [], hint: NO_DEPARTMENTS_YET, mustHave: false });
    expect(NO_DEPARTMENTS_YET).toBe('עדין לא הוגדר במערכת מחלקות עבור יחידה זאת');
  });

  it('offers a control officer only the departments the app knows, never none', () => {
    const choice = ownUnitDepartments({ unit_id: 7, permissions: [{ name: 'transportation_control_officer_8' }] }, catalog, '1');
    expect(choice.options.map((department) => department.id)).toEqual([1]);
    expect(choice.mustHave).toBe(true);
    expect(choice.hint).toBe(DEPARTMENT_MUST_BE_SHARED);
  });

  it('keeps the saved department listed when it can no longer be picked', () => {
    const choice = ownUnitDepartments({ unit_id: 7, department_name: 'סגורה', permissions: [] }, catalog, '10');
    expect(choice.options[0]).toEqual({ id: 10, name: 'סגורה (לא זמינה לבחירה)' });
    expect(choice.options.map((department) => department.id)).toEqual([10, 1, 9]);
  });
});

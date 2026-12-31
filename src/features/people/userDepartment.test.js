import { describe, expect, it } from 'vitest';
import { DEPARTMENT_MUST_BE_SHARED } from './permissions';
import {
  DEPARTMENT_SET_BY_OTHERS,
  DEPARTMENT_SET_IN_DETAILS,
  maySetDepartment,
  NO_DEPARTMENTS_YET,
  OFFICER_WITHOUT_DEPARTMENT,
  officerDepartmentProblem,
  ownUnitDepartments,
} from './userDepartment';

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

  it('asks the same of the רמ"ד תו"ב who only looks, and of nobody else', () => {
    const mustHave = (name) => ownUnitDepartments({ unit_id: 7, permissions: [{ name: 'user_1' }, { name }] }, catalog, '1').mustHave;
    expect(['control_officer_1', 'out_unit_food_control_officer_10', 'approver_1', 'interview_coordinator_14'].map(mustHave)).toEqual([true, true, false, false]);
  });

  it('keeps the saved department listed when it can no longer be picked', () => {
    const choice = ownUnitDepartments({ unit_id: 7, department_name: 'סגורה', permissions: [] }, catalog, '10');
    expect(choice.options[0]).toEqual({ id: 10, name: 'סגורה (לא זמינה לבחירה)' });
    expect(choice.options.map((department) => department.id)).toEqual([10, 1, 9]);
  });

  it('offers the departments of the unit the super admin moves the person to, without the saved one', () => {
    const choice = ownUnitDepartments({ unit_id: 7, department_name: 'סגורה', permissions: [] }, catalog, '10', 8);
    expect(choice.options.map((department) => department.id)).toEqual([20]);
    expect(ownUnitDepartments({ unit_id: 7, permissions: [] }, catalog, '1', 99).hint).toBe(NO_DEPARTMENTS_YET);
  });
});

describe('officerDepartmentProblem', () => {
  const ask = (departmentId, canSet = false) => officerDepartmentProblem({ unitId: 7, departmentId, catalog, canSet });

  it('passes a shared, active department of the person’s unit', () => {
    expect(ask(1)).toBeNull();
  });

  it('says the department is missing, and who sets it in the details dialog', () => {
    expect(ask(null)).toBe(`${OFFICER_WITHOUT_DEPARTMENT}. ${DEPARTMENT_SET_BY_OTHERS}`);
    expect(ask(null, true)).toBe(`${OFFICER_WITHOUT_DEPARTMENT}. ${DEPARTMENT_SET_IN_DETAILS}`);
  });

  it('refuses a department the app does not know, or one switched off', () => {
    expect(ask(9)).toBe(`${DEPARTMENT_MUST_BE_SHARED}. ${DEPARTMENT_SET_BY_OTHERS}`);
    expect(ask(10, true)).toBe(`${DEPARTMENT_MUST_BE_SHARED}. ${DEPARTMENT_SET_IN_DETAILS}`);
  });

  it('checks only that there is one when the catalog does not say which are shared', () => {
    const plain = { departments: [{ id: 3, unit_id: 7, name: 'כלשהי', is_active: true }] };
    expect(officerDepartmentProblem({ unitId: 7, departmentId: 3, catalog: plain, canSet: false })).toBeNull();
  });
});

describe('maySetDepartment (the select in the details window)', () => {
  const commander = { is_admin: true, user: { unit_id: 7 } };

  it('is open to the super admin for everybody, and to the camp commander for the people of the own unit', () => {
    expect(maySetDepartment({ is_super_admin: true }, { unit_id: 8 })).toBe(true);
    expect(maySetDepartment(commander, { unit_id: 7 })).toBe(true);
    expect(maySetDepartment(commander, { unit_id: 8 })).toBe(false);
  });

  it('is closed for a person who left, for one the commander may not manage, and for one with no unit', () => {
    expect(maySetDepartment({ is_super_admin: true }, { unit_id: 7, is_deleted: true })).toBe(false);
    expect(maySetDepartment(commander, { unit_id: 7, can_manage: false })).toBe(false);
    expect(maySetDepartment({ is_admin: true, user: { unit_id: null } }, { unit_id: null })).toBe(false);
  });

  it('is closed for everybody else', () => {
    expect(maySetDepartment({ user: { unit_id: 7 } }, { unit_id: 7 })).toBe(false);
    expect(maySetDepartment(commander, null)).toBe(false);
  });
});

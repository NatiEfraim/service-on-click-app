import { describe, expect, it, vi } from 'vitest';

import { catalogDepartmentsOf, departmentAreaShown, departmentChoices, departmentProblem, holdsControlOfficerPermission } from './departmentOptions';
import { DEPARTMENT_MUST_BE_SHARED, DEPARTMENT_REQUIRED } from './permissions';
import { DetailsSaveFailure, saveUserDetails } from './userDetails';

const shared = { id: 1, name: 'א', is_shared: true };
const local = { id: 2, name: 'ב', is_shared: false };

describe('holdsControlOfficerPermission', () => {
  it('finds a control-officer permission name', () => {
    expect(holdsControlOfficerPermission([{ name: 'approver_3' }, { name: 'transportation_control_officer_8' }])).toBe(true);
    expect(holdsControlOfficerPermission(['out_unit_food_control_officer_10'])).toBe(true);
    expect(holdsControlOfficerPermission([{ name: 'approver_8' }])).toBe(false);
    expect(holdsControlOfficerPermission(undefined)).toBe(false);
  });
});

describe('catalogDepartmentsOf', () => {
  const catalog = { departments: [{ id: 1, unit_id: 5 }, { id: 2, unit_id: 5, is_active: false }, { id: 3, unit_id: 6 }] };
  it('lists the active departments of the unit', () => {
    expect(catalogDepartmentsOf(catalog, 5).map((d) => d.id)).toEqual([1]);
    expect(catalogDepartmentsOf(catalog, null)).toEqual([]);
  });
});

describe('departmentChoices', () => {
  it('offers every department to a non-officer', () => {
    const result = departmentChoices({ departments: [shared, local], officer: false, currentDepartment: 2, currentName: 'ב' });
    expect(result.options).toEqual([shared, local]);
    expect(result.currentOutside).toBeNull();
  });
  it('limits an officer to shared departments and shows the current one aside', () => {
    const result = departmentChoices({ departments: [shared, local], officer: true, currentDepartment: 2, currentName: 'ב' });
    expect(result.options).toEqual([shared]);
    expect(result.currentOutside).toEqual({ id: 2, name: 'ב', why: 'לא מוכרת לאפליקציה' });
  });
  it('marks a current department missing from the list as disabled', () => {
    const result = departmentChoices({ departments: [shared], officer: false, currentDepartment: 9, currentName: undefined });
    expect(result.currentOutside).toEqual({ id: 9, name: 'מחלקה', why: 'מושבתת' });
  });
  it('keeps the current department, without calling it disabled, when the unit list is empty', () => {
    expect(departmentChoices({ departments: [], officer: false, currentDepartment: 9, currentName: 'ט' }).currentOutside).toEqual({ id: 9, name: 'ט', why: null });
  });
  it('does not show the old department after a unit change', () => {
    expect(departmentChoices({ departments: [shared], officer: false, currentDepartment: 9, unitChanged: true }).currentOutside).toBeNull();
  });
});

describe('departmentProblem', () => {
  const base = { departments: [shared, local], options: [shared], knowsShared: true };
  it('requires a department when the unit has some', () => {
    expect(departmentProblem({ ...base, chosen: null, officer: false })).toBe('יש לבחור מחלקה למשתמש.');
    expect(departmentProblem({ ...base, departments: [], options: [], chosen: null, officer: true })).toBe(DEPARTMENT_REQUIRED);
    expect(departmentProblem({ ...base, departments: [], options: [], chosen: null, officer: false })).toBeNull();
  });
  it('keeps an officer on shared departments', () => {
    expect(departmentProblem({ ...base, chosen: 2, officer: true })).toBe(DEPARTMENT_MUST_BE_SHARED);
    expect(departmentProblem({ ...base, chosen: 1, officer: true })).toBeNull();
    expect(departmentProblem({ ...base, chosen: 2, officer: false })).toBeNull();
  });
});

describe('saveUserDetails', () => {
  it('runs details then department', async () => {
    const calls = [];
    const api = {
      setDetails: vi.fn(async () => calls.push('details')),
      setDepartment: vi.fn(async () => calls.push('department')),
    };
    const result = await saveUserDetails(api, 'u', { body: { phone: null }, departmentId: null });
    expect(calls).toEqual(['details', 'department']);
    expect(api.setDepartment).toHaveBeenCalledWith('u', null);
    expect(result.saved).toEqual(['details', 'department']);
  });
  it('skips steps that did not change', async () => {
    const api = { setDetails: vi.fn(), setDepartment: vi.fn() };
    await saveUserDetails(api, 'u', { body: null, departmentId: 4 });
    expect(api.setDetails).not.toHaveBeenCalled();
    expect(api.setDepartment).toHaveBeenCalledWith('u', 4);
  });
  it('reports which step failed and what was already saved', async () => {
    const boom = new Error('x');
    const api = { setDetails: vi.fn(async () => ({})), setDepartment: vi.fn(async () => Promise.reject(boom)) };
    const error = await saveUserDetails(api, 'u', { body: { phone: '0501234567' }, departmentId: 3 }).catch((e) => e);
    expect(error).toBeInstanceOf(DetailsSaveFailure);
    expect(error.failed).toBe('department');
    expect(error.saved).toEqual(['details']);
    expect(error.cause).toBe(boom);
  });
});

describe('departmentAreaShown', () => {
  it('is hidden without an officer grant or unit change', () => {
    expect(departmentAreaShown({ officer: false })).toBe(false);
  });
  it('shows for an officer grant', () => {
    expect(departmentAreaShown({ officer: true })).toBe(true);
  });
  it('shows when the unit changes', () => {
    expect(departmentAreaShown({ officer: false, unitChanged: true })).toBe(true);
  });
});

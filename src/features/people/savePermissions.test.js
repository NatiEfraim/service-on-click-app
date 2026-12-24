import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/endpoints', () => ({
  peopleApi: { assignApprover: vi.fn(), assignAdmin: vi.fn(), setUnit: vi.fn(), setDepartment: vi.fn(), addUnitRoles: vi.fn(), updateUnitRoles: vi.fn(), removeUnitRoles: vi.fn() },
}));

import { peopleApi } from '@/lib/api/endpoints';
import { SaveFailure, saveUnitPermissions } from './savePermissions';

const approver = [{ booking_type_id: 8, is_transportation_control_officer: true }];
const admin = [{ booking_type_id: 3, is_admin: true }];
const called = () => Object.keys(peopleApi).filter((name) => peopleApi[name].mock.calls.length);

beforeEach(() => vi.clearAllMocks());

describe('saveUnitPermissions: the own unit', () => {
  it('saves approver roles without a department, then commander roles, and nothing else', async () => {
    expect(await saveUnitPermissions('u1', null, { approver, admin, removeFrom: null, reason: 'מינוי' })).toEqual(['roles', 'admin']);
    expect(peopleApi.assignApprover).toHaveBeenCalledWith({ uuid: 'u1', reason: 'מינוי', role_assignments: approver });
    expect(peopleApi.assignAdmin).toHaveBeenCalledWith({ uuid: 'u1', reason: 'מינוי', role_assignments: admin });
    expect(called()).toEqual(['assignApprover', 'assignAdmin']);
  });

  it('skips the empty parts', async () => {
    expect(await saveUnitPermissions('u1', null, { approver: [], admin, removeFrom: null, reason: 'x' })).toEqual(['admin']);
    expect(called()).toEqual(['assignAdmin']);
  });

  it('removes the roles given apart through the unit-roles API, never adding any there', async () => {
    expect(await saveUnitPermissions('u1', null, { approver: [], admin: [], removeFrom: 4, reason: 'x' })).toEqual(['separate']);
    expect(peopleApi.removeUnitRoles).toHaveBeenCalledWith('u1', 4, 'x');
    expect(called()).toEqual(['removeUnitRoles']);
  });

  it('reports the parts already saved when a later step fails', async () => {
    peopleApi.assignAdmin.mockRejectedValueOnce(new Error('boom'));
    const error = await saveUnitPermissions('u1', null, { approver, admin, removeFrom: 4, reason: 'x' }).catch((e) => e);
    expect(error).toBeInstanceOf(SaveFailure);
    expect(error.saved).toEqual(['roles']);
    expect(peopleApi.removeUnitRoles).not.toHaveBeenCalled();
  });
});

describe('saveUnitPermissions: another unit', () => {
  const roles = [{ booking_type_id: 3, role: 'approver' }];

  it('adds a unit not held yet and updates a held one', async () => {
    await saveUnitPermissions('u1', 9, { roles, departmentId: 7, held: false, reason: 'x' });
    expect(peopleApi.addUnitRoles).toHaveBeenCalledWith('u1', { unit_id: 9, department_id: 7, roles, reason: 'x' });
    await saveUnitPermissions('u1', 9, { roles, departmentId: null, held: true, reason: 'x' });
    expect(peopleApi.updateUnitRoles).toHaveBeenCalledWith('u1', 9, { department_id: null, roles, reason: 'x' });
    expect(called()).toEqual(['addUnitRoles', 'updateUnitRoles']);
  });

  it('removes the unit when no role is left', async () => {
    await saveUnitPermissions('u1', 9, { roles: [], departmentId: null, held: true, reason: 'x' });
    expect(peopleApi.removeUnitRoles).toHaveBeenCalledWith('u1', 9, 'x');
    expect(called()).toEqual(['removeUnitRoles']);
  });

  it('fails the same way as the own unit', async () => {
    peopleApi.updateUnitRoles.mockRejectedValueOnce(new Error('boom'));
    const error = await saveUnitPermissions('u1', 9, { roles, departmentId: null, held: true, reason: 'x' }).catch((e) => e);
    expect(error).toBeInstanceOf(SaveFailure);
    expect(error.saved).toEqual([]);
  });
});

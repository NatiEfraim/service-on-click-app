import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/endpoints', () => ({
  peopleApi: { assignApprover: vi.fn(), assignAdmin: vi.fn(), addUnitRoles: vi.fn(), saveUnitRoles: vi.fn(), removeUnitRoles: vi.fn() },
}));

import { peopleApi } from '@/lib/api/endpoints';
import { SaveFailure, savePermissionsPlan } from './savePermissions';

const units = [
  { action: 'add', unitId: 50, body: { unit_id: 50, department_id: null, roles: [{ booking_type_id: 1, role: 'approver' }], reason: 'מינוי' } },
  { action: 'save', unitId: 2, body: { department_id: 9, roles: [{ booking_type_id: 8, role: 'vice_approver' }], reason: 'מינוי' } },
  { action: 'remove', unitId: 3, reason: 'מינוי' },
];

describe('savePermissionsPlan - roles in other units', () => {
  beforeEach(() => vi.clearAllMocks());

  it('runs every unit step after the own unit, POST / PUT / DELETE', async () => {
    const saved = await savePermissionsPlan('u1', { approver: [], admin: [], units, reason: 'מינוי' });

    expect(saved).toEqual(['units']);
    expect(peopleApi.addUnitRoles).toHaveBeenCalledWith('u1', units[0].body);
    expect(peopleApi.saveUnitRoles).toHaveBeenCalledWith('u1', 2, units[1].body);
    expect(peopleApi.removeUnitRoles).toHaveBeenCalledWith('u1', 3, 'מינוי');
    expect(peopleApi.assignApprover).not.toHaveBeenCalled();
  });

  it('a plan without units is the plan of before', async () => {
    expect(await savePermissionsPlan('u1', { approver: [{ booking_type_id: 1, is_approver: true }], admin: [], reason: null })).toEqual(['roles']);
    expect(peopleApi.addUnitRoles).not.toHaveBeenCalled();
  });

  it('reports what was already saved when a unit step fails', async () => {
    peopleApi.saveUnitRoles.mockRejectedValueOnce(Object.assign(new Error('x'), { response: { status: 422, data: { message: 'המחלקה אינה שייכת ליחידה שנבחרה' } } }));

    const failure = await savePermissionsPlan('u1', { approver: [{ booking_type_id: 1, is_approver: true }], admin: [], units, reason: 'מינוי' }).catch((e) => e);

    expect(failure).toBeInstanceOf(SaveFailure);
    expect(failure.saved).toEqual(['roles', 'units']);
    expect(peopleApi.removeUnitRoles).not.toHaveBeenCalled();
  });
});

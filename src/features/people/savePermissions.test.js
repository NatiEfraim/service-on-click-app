import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/endpoints', () => ({
  peopleApi: { assignApprover: vi.fn(), assignAdmin: vi.fn(), setUnit: vi.fn(), setDepartment: vi.fn() },
}));

import { peopleApi } from '@/lib/api/endpoints';
import { SaveFailure, savePermissionsPlan } from './savePermissions';

const approver = [{ booking_type_id: 8, is_transportation_control_officer: true }];
const admin = [{ booking_type_id: 3, is_admin: true }];

describe('savePermissionsPlan', () => {
  beforeEach(() => vi.clearAllMocks());

  it('saves approver roles without a department, then commander roles, and never touches unit or department', async () => {
    const saved = await savePermissionsPlan('u1', { approver, admin, reason: 'מינוי' });
    expect(saved).toEqual(['roles', 'admin']);
    expect(peopleApi.assignApprover).toHaveBeenCalledWith({ uuid: 'u1', reason: 'מינוי', role_assignments: approver });
    expect(peopleApi.assignApprover.mock.calls[0][0]).not.toHaveProperty('department_id');
    expect(peopleApi.assignAdmin).toHaveBeenCalledWith({ uuid: 'u1', reason: 'מינוי', role_assignments: admin });
    expect(peopleApi.setUnit).not.toHaveBeenCalled();
    expect(peopleApi.setDepartment).not.toHaveBeenCalled();
  });

  it('skips the empty parts', async () => {
    expect(await savePermissionsPlan('u1', { approver: [], admin, reason: null })).toEqual(['admin']);
    expect(peopleApi.assignApprover).not.toHaveBeenCalled();
  });

  it('reports the parts already saved when a later step fails', async () => {
    peopleApi.assignAdmin.mockRejectedValueOnce(new Error('boom'));
    const error = await savePermissionsPlan('u1', { approver, admin, reason: 'x' }).catch((e) => e);
    expect(error).toBeInstanceOf(SaveFailure);
    expect(error.saved).toEqual(['roles']);
  });
});

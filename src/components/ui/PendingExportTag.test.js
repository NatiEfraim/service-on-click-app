import { describe, expect, it } from 'vitest';
import { awaitsExport } from './PendingExportTag';
import { mergeRoleHolders, personFromUser } from '@/features/people/people';

describe('awaitsExport', () => {
  it('is true only for an explicit false', () => {
    expect(awaitsExport(false)).toBe(true);
    expect(awaitsExport(true)).toBe(false);
    expect(awaitsExport(undefined)).toBe(false);
    expect(awaitsExport(null)).toBe(false);
  });
});

describe('the people rows carry is_exported_role', () => {
  it('reads it from /users', () => {
    const row = personFromUser({ uuid: 'u', name: 'א', roles: [], permissions: [], is_exported_role: false });
    expect(row.exportedRole).toBe(false);
  });

  it('a holder waits when either list says so', () => {
    const approver = { uuid: 'u', full_name: 'א', permissions: [], is_exported_role: true };
    const admin = { uuid: 'u', full_name: 'א', is_exported_role: false };
    const [holder] = mergeRoleHolders([approver], [admin]);
    expect(holder.exportedRole).toBe(false);
  });
});

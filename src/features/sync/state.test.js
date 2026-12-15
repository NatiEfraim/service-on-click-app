import { describe, expect, it } from 'vitest';
import { conflictBooking, syncProblemCount } from './state';

describe('sync overview state', () => {
  it('counts all server problems even when recent lists omit older failures', () => {
    expect(syncProblemCount({ failed_files: 151, blocked_files: 2, open_conflicts: 51 })).toBe(204);
  });

  it('passes cancellation status and booking identity to conflict resolution', () => {
    const conflict = { id: 3, booking_serial: 123, booking_uuid: 'uuid', internal_status_id: 2, internal_label: 'internal', external_status_id: 6, external_label: 'cancelled' };
    expect(conflictBooking(conflict)).toEqual({
      serial_number: 123, uuid: 'uuid', status_id: 2, status_label: 'internal',
      sync: { open_conflict: conflict, ext_status_id: 6, ext_status_label: 'cancelled' },
    });
  });
});

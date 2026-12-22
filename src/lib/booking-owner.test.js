import { describe, expect, it } from 'vitest';
import { ownerLabel } from './booking-owner';

describe('ownerLabel', () => {
  it('names the requester by name, else personal number, else ID number', () => {
    expect(ownerLabel({ owner_name: 'דנה', owner_personal_number: '8123456', owner_personal_id: '300000999' })).toBe('דנה');
    expect(ownerLabel({ owner_name: null, owner_personal_number: '8123456', owner_personal_id: '300000999' })).toBe('8123456');
    expect(ownerLabel({ owner_name: '', owner_personal_number: null, owner_personal_id: '300000999' })).toBe('300000999');
    expect(ownerLabel({})).toBe('');
    expect(ownerLabel(null)).toBe('');
  });
});

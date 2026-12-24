import { describe, expect, it } from 'vitest';
import { keys } from '@/lib/api/keys';
import { domainTypeIds } from './domainTypes';

const catalog = {
  booking_types: [1, 2, 3, 8, 10, 14, 20].map((id) => ({ id })),
  units: [
    { id: 1, code: 'H', name: 'חט"ל', booking_type_ids: [1, 2, 3, 8, 10, 14, 20] },
    { id: 3, code: 'M', name: 'מקטנא"ר', booking_type_ids: [2, 3] },
    { id: 4, code: 'R', name: 'רמון', booking_type_ids: [] },
  ],
  departments: [
    { id: 2, unit_id: 1, name: 'משקים ומטה', booking_type_ids: [1, 2, 3, 8, 10, 14, 20] },
    { id: 9, unit_id: 3, name: 'תוא"ם', booking_type_ids: [3] },
    { id: 10, unit_id: 3, name: 'מנהלה', booking_type_ids: [] },
  ],
};

const superAdmin = { is_super_admin: true };
const unit = (id) => catalog.units.find((row) => row.id === id);
const department = (id) => catalog.departments.find((row) => row.id === id);

describe('domainTypeIds', () => {
  it('gives the super admin a card for each booking type the picked unit has', () => {
    expect(domainTypeIds(superAdmin, catalog, unit(3))).toEqual([2, 3]);
  });

  it('narrows to the picked department, and widens back for the whole unit', () => {
    expect(domainTypeIds(superAdmin, catalog, unit(3), department(9))).toEqual([3]);
    expect(domainTypeIds(superAdmin, catalog, unit(3), null)).toEqual([2, 3]);
  });

  it('leaves a unit or a department without booking types empty', () => {
    expect(domainTypeIds(superAdmin, catalog, unit(4))).toEqual([]);
    expect(domainTypeIds(superAdmin, catalog, unit(3), department(10))).toEqual([]);
  });

  it('puts ביטחון מידע after the camp types and תקשוב last, in catalog order within each', () => {
    expect(domainTypeIds(superAdmin, catalog, unit(1))).toEqual([1, 2, 3, 8, 10, 14, 20]);
    expect(domainTypeIds(superAdmin, { ...catalog, booking_types: [20, 14, 10, 1].map((id) => ({ id })) }, { booking_type_ids: [1, 10, 14, 20] })).toEqual([10, 1, 14, 20]);
  });

  it('shows every booking type, as before, while the catalog does not list a unit\'s types yet', () => {
    expect(domainTypeIds(superAdmin, catalog, { id: 1, name: 'חט"ל' })).toEqual([1, 2, 3, 8, 10, 14, 20]);
  });

  it('keeps showing anyone else the types they lead, whatever the unit has', () => {
    const me = { is_super_admin: false, user: { unit_id: 3 }, route_owner_booking_types: [14], permissions: ['admin_8', 'approver_2'] };
    expect(domainTypeIds(me, catalog, unit(3))).toEqual([2, 8, 14]);
  });

  it('gives a vice approver the camp types they are vice approver of, never a ביטחון מידע or תקשוב one', () => {
    const me = { is_super_admin: false, user: { unit_id: 1 }, permissions: ['vice_approver_1', 'vice_approver_10', 'vice_approver_20'] };
    expect(domainTypeIds(me, catalog, unit(1))).toEqual([1, 10]);
  });
});

describe('keys.settings', () => {
  it('keeps the unit card key as it was, and makes it the prefix of every department card key', () => {
    expect(keys.settings(1, 8)).toEqual(['settings', 1, 8]);
    expect(keys.settings(1, 8, null)).toEqual(['settings', 1, 8]);
    expect(keys.settings(1, 8, 2)).toEqual(['settings', 1, 8, 2]);
  });
});

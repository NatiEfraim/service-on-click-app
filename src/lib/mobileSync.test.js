import { describe, expect, it } from 'vitest';

import { MOBILE_BOOKING_TYPE_IDS, MOBILE_REACH_TIP, cleanPhone, isMobilePhone, isMobileSyncedType, mobileGrantWarning, mobileReachGap } from './mobileSync';

const person = (overrides) => ({ phone: '0501234567', affiliation: { unitName: 'מחנה' }, grants: [], isSuperAdmin: false, ...overrides });
const userOn = (...ids) => [{ role: 'user', bookingTypeIds: ids }];

describe('mobileSync', () => {
  it('holds the nine booking types of the mobile app', () => {
    expect(MOBILE_BOOKING_TYPE_IDS).toEqual([1, 2, 3, 4, 5, 8, 10, 11, 13]);
    expect(MOBILE_BOOKING_TYPE_IDS.filter((id) => id >= 14)).toEqual([]);
    expect(isMobileSyncedType('8')).toBe(true);
    expect(isMobileSyncedType(14)).toBe(false);
    expect(isMobileSyncedType(20)).toBe(false);
  });

  it('normalises a phone number the way the server does', () => {
    expect(cleanPhone('053-1234567')).toBe('0531234567');
    expect(cleanPhone('972531234567')).toBe('0531234567');
    expect(cleanPhone('531234567')).toBe('0531234567');
    expect(isMobilePhone('050-123-4567')).toBe(true);
    expect(isMobilePhone('03-1234567')).toBe(false);
    expect(isMobilePhone(null)).toBe(false);
  });

  it('says nothing about a person the mobile app never hears about', () => {
    expect(mobileReachGap(person({ grants: userOn(20, 26), phone: null }))).toBe(null);
    expect(mobileReachGap(person({ grants: userOn(14, 15), phone: null, affiliation: null }))).toBe(null);
    expect(mobileReachGap(person({ grants: [], phone: null }))).toBe(null);
  });

  it('names the missing field of a person who does reach the app', () => {
    expect(mobileReachGap(person({ grants: userOn(8), phone: null }))).toBe('phone');
    expect(mobileReachGap(person({ grants: userOn(8), phone: '03-1234567' }))).toBe('phone');
    expect(mobileReachGap(person({ grants: userOn(8), affiliation: null }))).toBe('unit');
    expect(mobileReachGap(person({ grants: userOn(8) }))).toBe(null);
  });

  it('names a missing ID number, and only where the list says that there is none', () => {
    expect(mobileReachGap(person({ grants: userOn(8), personalId: null }))).toBe('idNumber');
    expect(mobileReachGap(person({ grants: userOn(8), personalId: '034879304' }))).toBe(null);
    expect(mobileReachGap(person({ grants: userOn(8), personalId: undefined }))).toBe(null);
    expect(mobileReachGap(person({ grants: userOn(20), personalId: null }))).toBe(null);
    expect(MOBILE_REACH_TIP[mobileReachGap(person({ grants: userOn(8), personalId: null }))]).toContain('תעודת זהות');
  });

  it('warns before a role is given to a person the app will not hear about, and says what is missing', () => {
    expect(mobileGrantWarning({ personal_id: '034879304', phone: '0541234567' })).toBe('');
    expect(mobileGrantWarning({ personal_id: '034879304', phone: '037368839' })).toContain('לאדם זה אין מספר נייד, ולכן');
    expect(mobileGrantWarning({ personal_id: null, phone: '0541234567' })).toContain('לאדם זה אין תעודת זהות, ולכן');
    expect(mobileGrantWarning({ personal_id: null, phone: null })).toContain('לאדם זה אין תעודת זהות ואין מספר נייד, ולכן');
  });

  it('treats a commander and a super admin as reaching the app', () => {
    expect(mobileReachGap(person({ isSuperAdmin: true, phone: null }))).toBe('phone');
    expect(mobileReachGap(person({ grants: [{ role: 'commander', bookingTypeIds: null }], phone: null }))).toBe('phone');
  });

  it('judges a mixed person by their mobile role alone', () => {
    expect(mobileReachGap(person({ grants: [...userOn(8), { role: 'vice_approver', bookingTypeIds: [20] }], phone: null }))).toBe('phone');
  });

  it('keeps quiet about a phone it was never told, and still reports the unit it was told', () => {
    const fromCommandersList = { phone: undefined, grants: [{ role: 'commander', bookingTypeIds: null }], isSuperAdmin: false };
    expect(mobileReachGap({ ...fromCommandersList, affiliation: { unitName: 'חט"ל' } })).toBe(null);
    expect(mobileReachGap({ ...fromCommandersList, affiliation: null })).toBe('unit');
  });
});

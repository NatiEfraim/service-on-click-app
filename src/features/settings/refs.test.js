import { describe, expect, it } from 'vitest';
import { draftFromValue, draftProblems, draftToValue, isDatesReference, isDraftDirty, refInputKind, refKeyLabel, refRange } from './refs';

describe('isDatesReference', () => {
  it('sets the blocked-dates list apart from the operating settings', () => {
    expect(isDatesReference({ name: 'restriction_dates_car_booking' })).toBe(true);
    expect(isDatesReference({ name: 'restrictions_car_booking' })).toBe(false);
    expect(isDatesReference({ name: 'restrictions_car_maintenance_booking' })).toBe(false);
  });
});

describe('refInputKind', () => {
  it('reads how to edit a key off its current value', () => {
    expect(refInputKind('stock_cars', 15)).toBe('number');
    expect(refInputKind('start_time', '08:00')).toBe('time');
    expect(refInputKind('contact_phone', '03-7371111')).toBe('phone');
    expect(refInputKind('count_businsday', true)).toBe('boolean');
    expect(refInputKind('something', 'text')).toBe('text');
  });

  it('labels the known keys and shows an unknown one as it is', () => {
    expect(refKeyLabel('start_time')).toBe('משעה');
    expect(refKeyLabel('brand_new_key')).toBe('brand_new_key');
  });
});

describe('drafts', () => {
  const original = { start_time: '08:00', end_time: '17:00' };

  it('starts equal to the server value and notices a change', () => {
    const draft = draftFromValue(original);
    expect(draft).toEqual({ start_time: '08:00', end_time: '17:00' });
    expect(isDraftDirty(original, draft)).toBe(false);
    expect(isDraftDirty(original, { ...draft, end_time: '18:00' })).toBe(true);
  });

  it('does not call a phone changed when only its dash is missing', () => {
    const stored = { contact_phone: '03-7371111' };
    expect(isDraftDirty(stored, { contact_phone: '037371111' })).toBe(false);
    expect(isDraftDirty(stored, { contact_phone: '037371112' })).toBe(true);
    expect(isDraftDirty(stored, { contact_phone: '' })).toBe(true);
    expect(isDraftDirty({ other: '03-7371111' }, { other: '037371111' })).toBe(true);
  });

  it('sends a changed phone as the digits that were typed', () => {
    expect(draftToValue({ contact_phone: '03-7371111' }, { contact_phone: '0533152523' })).toEqual({ contact_phone: '0533152523' });
  });

  it('keeps the type of a switch and of a number', () => {
    expect(draftFromValue({ count_businsday: true, max: 2 })).toEqual({ count_businsday: true, max: '2' });
  });

  it('sends EVERY key, numbers as numbers and switches as booleans', () => {
    const value = { stock_cars: 15, contact_phone: '03-7371111', count_businsday: true };
    const draft = { stock_cars: '20', contact_phone: ' 03-7371112 ', count_businsday: false };
    expect(draftToValue(value, draft)).toEqual({ stock_cars: 20, contact_phone: '03-7371112', count_businsday: false });
  });

  it('points at the keys that cannot be sent yet', () => {
    const value = { stock_cars: 15, start_time: '08:00', contact_phone: '03-7371111' };
    expect(draftProblems(value, { stock_cars: '', start_time: '', contact_phone: ' ' })).toEqual({
      stock_cars: 'יש להזין מספר',
      start_time: 'יש להזין שעה',
      contact_phone: 'יש למלא את השדה',
    });
    expect(draftProblems(value, { stock_cars: '-3', start_time: '09:30', contact_phone: '0501234567' })).toEqual({ stock_cars: 'יש להזין מספר חיובי' });
    expect(draftProblems(value, { stock_cars: '12', start_time: '09:30', contact_phone: '0501234567' })).toEqual({});
  });
});

describe('the order-ahead limit', () => {
  const value = { bookings_limit_time: 2 };

  it('has one name, in days, on every type', () => {
    expect(refKeyLabel('bookings_limit_time')).toBe('מספר ימים שלא ניתן להזמין מראש');
    expect(refKeyLabel('minimum_advance_days')).toBe('minimum_advance_days');
  });

  it('takes whole numbers up to 99, the most the file to the app can carry', () => {
    expect(refRange('bookings_limit_time')).toEqual({ min: 0, max: 99 });
    for (const good of ['0', '2', '5', '99']) expect(draftProblems(value, { bookings_limit_time: good }), good).toEqual({});
    expect(draftProblems(value, { bookings_limit_time: '100' })).toEqual({ bookings_limit_time: 'אפשר להזין עד 99' });
    expect(draftProblems(value, { bookings_limit_time: '2.5' })).toEqual({ bookings_limit_time: 'יש להזין מספר שלם' });
    expect(draftProblems(value, { bookings_limit_time: '-1' })).toEqual({ bookings_limit_time: 'יש להזין מספר חיובי' });
    expect(draftProblems(value, { bookings_limit_time: '' })).toEqual({ bookings_limit_time: 'יש להזין מספר' });
  });

  it('leaves every other number without a limit', () => {
    expect(refRange('stock_cars')).toEqual({ min: 1 });
    expect(draftProblems({ stock_cars: 15 }, { stock_cars: '150' })).toEqual({});
  });
});

it('rejects phone letters, punctuation and more than ten digits', () => {
  for (const phone of ['050-1234567', '12345678901', 'abc', 'אבג', '!@#']) {
    expect(draftProblems({ contact_phone: '' }, { contact_phone: phone })).toHaveProperty('contact_phone');
  }
  expect(draftProblems({ contact_phone: '' }, { contact_phone: '0501234567' })).toEqual({});
});

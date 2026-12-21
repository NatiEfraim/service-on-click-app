import { describe, expect, it } from 'vitest';
import { dayOf, SORTS } from './myRequestsList';

const row = (serial, createdAt) => ({ serial, createdAt });
const sorted = (order, rows) => [...rows].sort(SORTS.find((option) => option.value === order).compare).map((item) => item.serial);

describe('the opening time of a request', () => {
  it('belongs to the day it was opened on in Israel', () => {
    expect(dayOf('2026-12-21T00:30:00+02:00')).toBe('2026-12-21');
  });

  it('orders two requests of one day by their hour, not by their serial number', () => {
    const rows = [row(9001, '2026-12-21T08:15:00+02:00'), row(1002, '2026-12-21T14:30:00+02:00'), row(5003, '2026-12-20T23:59:00+02:00')];
    expect(sorted('new', rows)).toEqual([1002, 9001, 5003]);
    expect(sorted('old', rows)).toEqual([5003, 9001, 1002]);
  });
});

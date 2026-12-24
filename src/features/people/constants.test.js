import { expect, it } from 'vitest';
import { filtersWithin } from './constants';

const departments = [{ id: 10, unit_id: 1 }, { id: 30, unit_id: 3 }];
const filters = (unit, department = '') => ({ role: 'admin', unit, department });

it('keeps the people filters inside the chosen units', () => {
  expect(filtersWithin(filters('5', '50'), null, departments)).toEqual(filters('5', '50'));
  expect(filtersWithin(filters('3', '30'), [1, 3], departments)).toEqual(filters('3', '30'));
  expect(filtersWithin(filters('5'), [1, 3], departments)).toEqual(filters(''));
  expect(filtersWithin(filters('1', '10'), [1], departments)).toEqual(filters('', '10'));
  expect(filtersWithin(filters('', '30'), [1], departments)).toEqual(filters(''));
});

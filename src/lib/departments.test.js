import { describe, expect, it } from 'vitest';
import { unitDepartments } from './departments';

const catalog = {
  departments: [
    { id: 2, unit_id: 1, name: 'משקים ומטה' },
    { id: 9, unit_id: 3, name: 'תוא"ם' },
    { id: 10, unit_id: 3, name: 'מנהלה' },
  ],
};

describe('unitDepartments', () => {
  it('lists the departments of the picked unit only, whether its id came as a number or from the URL', () => {
    expect(unitDepartments(catalog, 3).map((row) => row.id)).toEqual([9, 10]);
    expect(unitDepartments(catalog, '3').map((row) => row.id)).toEqual([9, 10]);
    expect(unitDepartments(catalog, 4)).toEqual([]);
    expect(unitDepartments({}, 3)).toEqual([]);
  });
});

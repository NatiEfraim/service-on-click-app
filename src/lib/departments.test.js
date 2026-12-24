import { describe, expect, it } from 'vitest';
import { departmentsOfUnits, keepDepartments, unitDepartments } from './departments';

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

const twoUnits = {
  units: [{ id: 1, name: 'א' }, { id: 2, name: 'ב' }],
  departments: [{ id: 10, unit_id: 1, name: 'לוגיסטיקה' }, { id: 20, unit_id: 2, name: 'לוגיסטיקה' }, { id: 30, unit_id: 3, name: 'אחרת' }],
};

describe('departments of several units', () => {
  it('names the unit only when more than one is picked', () => {
    expect(departmentsOfUnits(twoUnits, '1').map((item) => item.label)).toEqual(['לוגיסטיקה']);
    expect(departmentsOfUnits(twoUnits, '1,2').map((item) => item.label)).toEqual(['לוגיסטיקה · א', 'לוגיסטיקה · ב']);
    expect(departmentsOfUnits(twoUnits, '')).toEqual([]);
  });

  it('names the unit by Vatican', () => {
    const catalog = { ...twoUnits, units: [{ id: 1, name: 'א', vatican_name: 'א 99' }, { id: 2, name: 'ב', vatican_name: null }] };
    expect(departmentsOfUnits(catalog, '1,2').map((item) => item.label)).toEqual(['לוגיסטיקה · א 99', 'לוגיסטיקה · ב']);
  });

  it('drops only the departments of a unit that was cleared', () => {
    expect(keepDepartments(twoUnits, '1,2', '10,20')).toBe('10,20');
    expect(keepDepartments(twoUnits, '2', '10,20')).toBe('20');
    expect(keepDepartments(twoUnits, '', '10')).toBe('');
  });
});

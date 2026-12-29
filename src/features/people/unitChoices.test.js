import { describe, expect, it } from 'vitest';
import { detailsSaved, otherDepartmentHint, unitChoices, vaticanDepartmentOf, vaticanUnitOf } from './unitChoices';

const DEPARTMENTS = [{ id: 11, name: 'לוגיסטיקה', is_active: true }];
const UNITS = [
  { id: 1, name: 'חט"ל', is_exported: false, departments: DEPARTMENTS },
  { id: 2, name: 'N', is_exported: true, departments: [] },
  { id: 3, name: 'מקטנא"ר', is_exported: true, departments: DEPARTMENTS },
];
const VATICAN = [
  { vatican_id: '1', name: 'חט"ל 99', used: true },
  { vatican_id: '87', name: 'אג"ת 87', used: false },
];

describe('unitChoices', () => {
  it('offers the ready units first, then the closed ones, each with what it still needs', () => {
    expect(unitChoices(UNITS, VATICAN)).toEqual([
      { value: '3', label: 'מקטנא"ר', missing: null, unitId: 3 },
      { value: '1', label: 'חט"ל · ממתינה לשליחה', missing: 'sent', unitId: 1 },
      { value: '2', label: 'N · ללא מחלקה', missing: 'departments', unitId: 2 },
      { value: 'vatican:87', label: 'אג"ת 87 · לא במערכת', missing: 'created', vaticanId: '87' },
    ]);
  });

  it('never closes the unit a person is in now', () => {
    expect(unitChoices(UNITS, [], 1).map(({ value, missing }) => [value, missing])).toEqual([['1', null], ['3', null], ['2', 'departments']]);
  });

  it('works while a list is still loading', () => {
    expect(unitChoices(UNITS, undefined).map((choice) => choice.value)).toEqual(['3', '1', '2']);
    expect(unitChoices(undefined, undefined)).toEqual([]);
    expect(unitChoices([{ id: 4, name: 'R' }], undefined, 4)).toEqual([{ value: '4', label: 'R', missing: null, unitId: 4 }]);
  });
});

describe('detailsSaved', () => {
  it('tells how many open requests a change of unit canceled, and nothing when it canceled none', () => {
    expect(detailsSaved(3)).toBe('פרטי המשתמש עודכנו. 3 קריאות פתוחות של המשתמש בוטלו.');
    expect(detailsSaved(0)).toBe('פרטי המשתמש עודכנו.');
    expect(detailsSaved(undefined)).toBe('פרטי המשתמש עודכנו.');
  });
});

describe('vaticanUnitOf', () => {
  it('locks the field to a unit of the system', () => {
    const person = { unit: 'מקטנא"ר 58', system_unit: { id: 3, name: 'מקטנא"ר', vatican_id: '58', vatican_name: 'מקטנא"ר 58', in_system: true } };
    expect(vaticanUnitOf(person, UNITS)).toEqual({ locked: true, name: 'מקטנא"ר', unit: UNITS[2], vaticanId: '58' });
    expect(vaticanUnitOf(person, undefined).unit).toBeNull();
  });

  it('locks it to a unit that is only on Vatican’s list, with no unit of ours', () => {
    const person = { unit: 'אג"ת 87', system_unit: { id: 40, name: 'אג"ת 87', vatican_id: '87', vatican_name: 'אג"ת 87', in_system: false } };
    expect(vaticanUnitOf(person, UNITS)).toEqual({ locked: true, name: 'אג"ת 87', unit: null, vaticanId: '87' });
  });

  it('locks it to the name Vatican gave when the unit is not even on the list', () => {
    expect(vaticanUnitOf({ unit: ' אגד 900 ', system_unit: null }, UNITS)).toEqual({ locked: true, name: 'אגד 900', unit: null, vaticanId: null });
  });

  it('leaves the choice free when Vatican gave no unit', () => {
    expect(vaticanUnitOf({ unit: null, system_unit: null }, UNITS)).toEqual({ locked: false, name: null, unit: null, vaticanId: null });
    expect(vaticanUnitOf(null, UNITS).locked).toBe(false);
  });
});

describe('vaticanDepartmentOf', () => {
  it('finds the department of the unit with the name Vatican gave, whatever the marks and spaces', () => {
    const departments = [{ id: 11, name: 'לוגיסטיקה' }, { id: 12, name: 'לי"ד' }];
    expect(vaticanDepartmentOf({ department: ' לי״ד ' }, departments)).toEqual({ name: 'לי״ד', department: departments[1] });
  });

  it('keeps the name when the unit has no such department, and nothing when Vatican gave none', () => {
    expect(vaticanDepartmentOf({ department: 'ענף תוכנה' }, DEPARTMENTS)).toEqual({ name: 'ענף תוכנה', department: null });
    expect(vaticanDepartmentOf({ department: null }, DEPARTMENTS)).toEqual({ name: null, department: null });
    expect(vaticanDepartmentOf({ department: '""' }, [{ id: 1, name: '' }]).department).toBeNull();
    expect(vaticanDepartmentOf(null, [])).toEqual({ name: null, department: null });
  });

  it('tells the name Vatican gave, and to choose another one only when there is one to choose', () => {
    expect(otherDepartmentHint('ענף תוכנה', DEPARTMENTS)).toBe('ב־Vatican: ענף תוכנה. אין ביחידה מחלקה בשם הזה, יש לבחור מחלקה מהרשימה.');
    expect(otherDepartmentHint('ענף תוכנה', [])).toBe('ב־Vatican: ענף תוכנה.');
  });
});

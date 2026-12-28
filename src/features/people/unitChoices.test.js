import { describe, expect, it } from 'vitest';
import { detailsSaved, NOT_IN_SYSTEM, unitChoices, vaticanUnitOf } from './unitChoices';

describe('unitChoices', () => {
  const system = [{ id: 1, name: 'חט"ל' }, { id: 2, name: 'N' }];
  const vatican = [
    { vatican_id: '1', name: 'חט"ל 99', used: true },
    { vatican_id: '87', name: 'אג"ת 87', used: false },
  ];

  it('offers the units of the system first, then Vatican’s other units, not pickable', () => {
    expect(unitChoices(system, vatican)).toEqual([
      { value: '1', label: 'חט"ל', inSystem: true },
      { value: '2', label: 'N', inSystem: true },
      { value: 'vatican:87', label: `אג"ת 87 · ${NOT_IN_SYSTEM}`, inSystem: false },
    ]);
  });

  it('still offers the units of the system while Vatican’s list is loading', () => {
    expect(unitChoices(system, undefined).map((choice) => choice.value)).toEqual(['1', '2']);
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
    expect(vaticanUnitOf({ system_unit: { id: 3, name: 'M', vatican_name: 'מקטנא"ר 58', in_system: true } })).toEqual({ locked: true, unitId: 3, name: 'M', problem: null });
  });

  it('blocks a unit that is only on Vatican’s list', () => {
    const unit = vaticanUnitOf({ system_unit: { id: 40, name: 'אג"ת 87', vatican_name: 'אג"ת 87', in_system: false } });
    expect(unit.locked).toBe(true);
    expect(unit.unitId).toBeNull();
    expect(unit.problem).toContain('אג"ת 87');
  });

  it('leaves the choice free when Vatican gives no unit we know', () => {
    expect(vaticanUnitOf({ system_unit: null })).toEqual({ locked: false, unitId: null, name: null, problem: null });
    expect(vaticanUnitOf(null).locked).toBe(false);
  });
});

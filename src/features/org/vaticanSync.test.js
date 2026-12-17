import { describe, expect, it } from 'vitest';
import { defaultSyncChoice, missingStep, syncErrorMessage, syncRunMessage, syncSummary, syncUnitChoices, UNIT_NOT_SYNCABLE, VATICAN_FAILED } from './vaticanSync';

// org/vatican-units, by name; and org, where M is linked to Vatican's unit 2, H (the base unit) to its unit 1, and N to none.
const VATICAN = [{ vatican_id: '55', name: 'בה"ד 1', used: false }, { vatican_id: '1', name: 'חט"ל 99', used: true }, { vatican_id: '2', name: 'מקטנא"ר 58', used: true }];
const H = { id: 1, code: 'H', vatican_id: '1', booking_type_ids: [1, 2] };
const N = { id: 2, code: 'N', vatican_id: null, booking_type_ids: [1] };
const M = { id: 3, code: 'M', vatican_id: 2, booking_type_ids: [] };

describe('the units of the people sync', () => {
  const choices = syncUnitChoices(VATICAN, [H, N, M]);

  it('are all of Vatican\'s, those in the system first, each with the unit it is there', () => {
    expect(choices.map((choice) => [choice.vatican_id, choice.unit?.code ?? null])).toEqual([['1', 'H'], ['2', 'M'], ['55', null]]);
  });
  it('start on the base unit, else on the first one in the system', () => {
    expect(defaultSyncChoice(choices).vatican_id).toBe('1');
    expect(defaultSyncChoice(syncUnitChoices(VATICAN, [N, M])).vatican_id).toBe('2');
    expect(defaultSyncChoice(syncUnitChoices(VATICAN, [N]))).toBeNull();
    expect(defaultSyncChoice([])).toBeNull();
  });
  it('ask for what is missing before a sync: the unit itself, then its booking types', () => {
    expect(choices.map(missingStep)).toEqual([null, 'types', 'add']);
    expect(missingStep(null)).toBeNull();
  });
});

describe('syncSummary', () => {
  it('lists the non-zero counts in Hebrew, in order', () => {
    expect(syncSummary({ created: 3, updated: 12, unchanged: 0, deleted: 1 })).toBe('נוצרו 3 · עודכנו 12 · נמחקו 1');
  });
  it('shows an unknown key by its own name', () => {
    expect(syncSummary({ mystery: 2 })).toBe('mystery 2');
  });
  it('is empty when nothing counted', () => {
    expect(syncSummary({ created: 0 })).toBe('');
    expect(syncSummary(undefined)).toBe('');
  });
});

describe('syncErrorMessage', () => {
  it('names a Vatican failure', () => {
    expect(syncErrorMessage({ status: 502, message: 'x' })).toBe(VATICAN_FAILED);
  });
  it('names the unit guard, but keeps a Hebrew validation message', () => {
    expect(syncErrorMessage({ status: 422, message: 'generic', fieldErrors: {} })).toBe(UNIT_NOT_SYNCABLE);
    expect(syncErrorMessage({ status: 422, message: 'היחידה שנבחרה לא נמצאה.', fieldErrors: { unit_id: ['x'] } })).toBe('היחידה שנבחרה לא נמצאה.');
  });
  it('passes the server message through otherwise (409 is Hebrew)', () => {
    expect(syncErrorMessage({ status: 409, message: 'סנכרון זה כבר רץ כעת.' })).toBe('סנכרון זה כבר רץ כעת.');
  });
});

describe('syncRunMessage', () => {
  it('puts the server messages in Hebrew and keeps Hebrew ones', () => {
    expect(syncRunMessage('Vatican returned no units; nothing was changed.')).toBe('Vatican החזיר רשימה ריקה של יחידות, לא בוצע שינוי.');
    expect(syncRunMessage('Vatican returned nobody for חט"ל 99; nothing was changed.')).toContain('חט"ל 99');
    expect(syncRunMessage('הסנכרון נכשל.')).toBe('הסנכרון נכשל.');
    expect(syncRunMessage('Something unknown')).toBe('הסנכרון נכשל.');
  });
});

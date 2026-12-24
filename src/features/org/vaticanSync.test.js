import { describe, expect, it } from 'vitest';
import { canPullUsers, createUnitHref, defaultSyncChoice, missingStep, syncCountDetail, syncErrorMessage, syncRunMessage, syncSummary, syncUnitChoices, UNIT_NOT_SYNCABLE, VATICAN_FAILED } from './vaticanSync';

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
    expect(syncSummary({ created: 3, updated: 12, unchanged: 0, deleted: 1 })).toBe('נוצרו 3 · עודכנו 12 · סומנו כלא פעילים 1');
  });
  it('names what happens to the people who left Vatican or moved: inactive with their open bookings canceled, or moved as plain users', () => {
    expect(syncSummary({ moved: 2, deleted: 4, canceled_bookings: 7 })).toBe('הועברו ליחידה כמשתמשים רגילים 2 · סומנו כלא פעילים 4 · קריאות פתוחות בוטלו 7');
    expect(syncCountDetail('users', 'moved', 2)).toBe('2 משתמשים הועברו ליחידה מיחידה אחרת, כמשתמשים רגילים - בלי התפקידים והמחלקה הקודמים.');
    expect(syncCountDetail('users', 'deleted', 4)).toBe('4 משתמשים סומנו כלא פעילים - התפקידים וההרשאות שלהם הוסרו.');
    expect(syncCountDetail('users', 'canceled_bookings', 7)).toBe('7 קריאות פתוחות של משתמשים לא פעילים בוטלו.');
    expect(syncCountDetail('users', 'restored', 1)).toBe('1 משתמשים חזרו לפעילות.');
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

describe('users-by-unit choices', () => {
  it('only units already in the system can be pulled', () => {
    expect(canPullUsers({ vatican_id: '1', unit: { id: 1 } })).toBe(true);
    expect(canPullUsers({ vatican_id: '2', unit: null })).toBe(false);
    expect(canPullUsers(null)).toBe(false);
    expect(canPullUsers({ vatican_id: '3', unit: { id: 3, is_exported: false } })).toBe(false);
    expect(canPullUsers({ vatican_id: '3', unit: { id: 3, is_exported: true } })).toBe(true);
    expect(defaultSyncChoice([{ vatican_id: '3', unit: { id: 1, is_exported: false } }, { vatican_id: '4', unit: { id: 4, is_exported: true } }]).vatican_id).toBe('4');
  });

  it('never defaults to a unit that is not created yet', () => {
    expect(defaultSyncChoice([{ vatican_id: '9', unit: null }])).toBeNull();
  });

  it('links to the create dialog for that Vatican unit', () => {
    expect(createUnitHref('A 1')).toBe('/manage/org?newUnit=A%201');
  });
});

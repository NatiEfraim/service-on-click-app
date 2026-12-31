import { describe, expect, it } from 'vitest';
import { canPullUsers, createUnitHref, defaultSyncChoice, lacksTypes, syncCountDetail, syncErrorMessage, syncRunMessage, syncSummary, syncUnitChoices, UNIT_NOT_SYNCABLE, unitAwaitsExport, VATICAN_FAILED } from './vaticanSync';

const VATICAN = [{ vatican_id: '55', name: 'בה"ד 1', used: false }, { vatican_id: '1', name: 'חט"ל 99', used: true }, { vatican_id: '2', name: 'מקטנא"ר 58', used: true }];
const H = { id: 1, code: 'H', vatican_id: '1', booking_type_ids: [1, 2], is_exported: true };
const N = { id: 2, code: 'N', vatican_id: null, booking_type_ids: [1], is_exported: true };
const M = { id: 3, code: 'M', vatican_id: 2, booking_type_ids: [], is_exported: true };
const waiting = (unit) => ({ ...unit, is_exported: false });

describe('the units of the people sync', () => {
  const choices = syncUnitChoices(VATICAN, [H, N, M]);

  it('are all of Vatican\'s, those in the system first, each with the unit it is there', () => {
    expect(choices.map((choice) => [choice.vatican_id, choice.unit?.code ?? null])).toEqual([['1', 'H'], ['2', 'M'], ['55', null]]);
  });
  it('can be pulled only when they are in the system and the application has them', () => {
    expect(choices.map(canPullUsers)).toEqual([true, true, false]);
    expect(syncUnitChoices(VATICAN, [H, waiting(M)]).map(canPullUsers)).toEqual([true, false, false]);
    expect(canPullUsers(null)).toBe(false);
  });
  it('say why not: waiting for the unit file, or not in the system at all', () => {
    expect(syncUnitChoices(VATICAN, [H, waiting(M)]).map(unitAwaitsExport)).toEqual([false, true, false]);
    expect(unitAwaitsExport(null)).toBe(false);
  });
  it('start on the base unit, else on the first one that can be pulled', () => {
    expect(defaultSyncChoice(choices).vatican_id).toBe('1');
    expect(defaultSyncChoice(syncUnitChoices(VATICAN, [N, M])).vatican_id).toBe('2');
    expect(defaultSyncChoice(syncUnitChoices(VATICAN, [waiting(H), M])).vatican_id).toBe('2');
    expect(defaultSyncChoice(syncUnitChoices(VATICAN, [waiting(H)]))).toBeNull();
    expect(defaultSyncChoice(syncUnitChoices(VATICAN, [N]))).toBeNull();
    expect(defaultSyncChoice([])).toBeNull();
  });
  it('ask for booking types before a sync', () => {
    expect(choices.map(lacksTypes)).toEqual([false, true, false]);
    expect(lacksTypes(null)).toBe(false);
  });
  it('lead to the new unit dialog for a unit that is not in the system', () => {
    expect(createUnitHref('A 1')).toBe('/manage/org?newUnit=A%201');
  });
});

describe('syncSummary', () => {
  it('lists the non-zero counts in Hebrew, in order', () => {
    expect(syncSummary({ created: 3, updated: 12, unchanged: 0, deleted: 1 })).toBe('נוצרו 3 · עודכנו 12 · סומנו כלא פעילים 1');
  });
  it('names what happens to the people who left Vatican or moved: inactive, or moved as plain users, with their open bookings canceled', () => {
    expect(syncSummary({ moved: 2, deleted: 4, canceled_bookings: 7 })).toBe('הועברו ליחידה כמשתמשים רגילים 2 · סומנו כלא פעילים 4 · קריאות פתוחות בוטלו 7');
    expect(syncCountDetail('users', 'moved', 2)).toBe('2 משתמשים הועברו ליחידה אחרת, כמשתמשים רגילים - בלי התפקידים והמחלקה הקודמים.');
    expect(syncCountDetail('users', 'deleted', 4)).toBe('4 משתמשים סומנו כלא פעילים - התפקידים וההרשאות שלהם הוסרו.');
    expect(syncCountDetail('users', 'canceled_bookings', 7)).toBe('7 קריאות פתוחות של מי שעזב או עבר ליחידה אחרת בוטלו.');
    expect(syncCountDetail('users', 'restored', 1)).toBe('1 משתמשים חזרו לפעילות.');
  });
  it('names what a pull by ranks gave, and who came twice', () => {
    expect(syncSummary({ created: 5, merged: 1, roles_given: 3, roles_refused: 0 })).toBe('נוצרו 5 · הגיעו פעמיים ונשמרו פעם אחת 1 · קיבלו הרשאות לפי דרגה 3');
    expect(syncCountDetail('users', 'merged', 2)).toBe('2 משתמשים הגיעו פעמיים מ-Vatican ונשמרו פעם אחת.');
    expect(syncCountDetail('users', 'roles_given', 3)).toBe('3 משתמשים קיבלו הרשאות לפי הדרגה שלהם.');
    expect(syncCountDetail('users', 'roles_refused', 2)).toBe('2 משתמשים לא קיבלו רמ"ד תו"ב: המחלקה שלהם אינה מוכרת לאפליקציה.');
    expect(syncCountDetail('users', 'merged', 1)).toBe('משתמש אחד הגיע פעמיים מ-Vatican ונשמר פעם אחת.');
    expect(syncCountDetail('users', 'roles_given', 1)).toBe('משתמש אחד קיבל הרשאות לפי הדרגה שלו.');
    expect(syncCountDetail('users', 'roles_refused', 1)).toBe('משתמש אחד לא קיבל רמ"ד תו"ב: המחלקה שלו אינה מוכרת לאפליקציה.');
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
  it('says why the unit was refused, in Hebrew', () => {
    expect(syncErrorMessage({ status: 422, message: 'generic', fieldErrors: {} })).toBe(UNIT_NOT_SYNCABLE);
    expect(syncErrorMessage({ status: 422, message: 'היחידה שנבחרה לא נמצאה.', fieldErrors: { unit_id: ['x'] } })).toBe('היחידה שנבחרה לא נמצאה.');
    expect(syncErrorMessage({ status: 422, message: 'היחידה כנף צפון 12 עוד לא נשלחה לאפליקציה.', fieldErrors: {} })).toBe('היחידה כנף צפון 12 עוד לא נשלחה לאפליקציה.');
    expect(syncErrorMessage({ status: 422, message: 'The Vatican unit "חט"ל 99" (1) is not an active unit of this system.', fieldErrors: {} })).toBe('היחידה חט"ל 99 אינה פעילה במערכת.');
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

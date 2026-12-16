import { describe, expect, it } from 'vitest';
import { syncErrorMessage, syncSummary, UNIT_NOT_SYNCABLE, VATICAN_FAILED, syncRunMessage } from './vaticanSync';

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

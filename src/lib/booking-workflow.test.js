import { describe, expect, it } from 'vitest';
import { holdDescription, holdMoveNote, isCancellationRequest, isHoldStatus } from './booking-workflow';
describe('booking holds', () => {
  it.each([8, 9, 10, '8'])('recognizes hold %s', (status) => expect(isHoldStatus(status)).toBe(true));
  it.each([1, 3, 4, 7, 11, 15, 17, null])('does not treat decision %s as a hold', (status) => expect(isHoldStatus(status)).toBe(false));
  it('distinguishes requester files from supplier waits', () => {
    expect(holdDescription(8)).toContain('קבצים');
    expect(holdDescription(9)).toContain('אישור ספק');
    expect(holdDescription(10)).toContain('מספר ספק');
    expect(holdDescription(3)).toBe('');
  });
  it('holds a request at the external party (19) only for transportation and out-unit food, which keep their stage', () => {
    expect([8, 10, '10'].map((type) => isHoldStatus(19, type))).toEqual([true, true, true]);
    expect([3, 4, 11, 13, undefined].map((type) => isHoldStatus(19, type))).toEqual([false, false, false, false, false]);
    expect(holdDescription(19)).toContain('גורם חיצוני');
  });
  it('says before the move where the request will wait', () => {
    const officer = { stage: 'control_officer', stage_label: 'ממתין לרמ"ד תו"ב' };
    expect(holdMoveNote(officer, 19)).toContain('נשארת באותו שלב: ממתין לרמ"ד תו"ב');
    expect(holdMoveNote(officer, 8)).toBe(holdMoveNote(officer, 19));
    expect(holdMoveNote({ stage: 'supplier_files' }, 9)).toContain('באחריות מפקד התחום');
    expect(holdMoveNote({ stage: 'supplier_files' }, 19)).toContain('בשלב הראשון');
  });
});
describe('a request to cancel', () => {
  it('is status 20 alone, and it is no hold: it waits for an answer', () => {
    expect([20, '20'].map(isCancellationRequest)).toEqual([true, true]);
    expect([6, 15, 19, null, undefined].some(isCancellationRequest)).toBe(false);
    expect(isHoldStatus(20)).toBe(false);
  });
});

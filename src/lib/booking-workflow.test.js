import { describe, expect, it } from 'vitest';
import { holdDescription, holdMoveNote, isCancellationRequest, isHoldStatus, stationOf } from './booking-workflow';
describe('booking holds', () => {
  it.each([8, 9, 10, '8'])('recognizes hold %s', (status) => expect(isHoldStatus(status)).toBe(true));
  it.each([1, 3, 4, 7, 11, 15, 17, null])('does not treat decision %s as a hold', (status) => expect(isHoldStatus(status)).toBe(false));
  it('distinguishes requester files from supplier waits', () => {
    expect(holdDescription(8)).toContain('קבצים');
    expect(holdDescription(9)).toContain('אישור ספק');
    expect(holdDescription(10)).toContain('מספר ספק');
    expect(holdDescription(3)).toBe('');
  });
  it('holds a request at the external party (19) on the six domains that have it, and on no other', () => {
    expect([3, 4, 8, 10, 11, 13, '10'].every((type) => isHoldStatus(19, type))).toBe(true);
    expect([1, 2, 5, 14, 20, undefined].some((type) => isHoldStatus(19, type))).toBe(false);
    expect(holdDescription(19)).toContain('גורם חיצוני');
  });
  it('says before the move that the request stays at its stage, whatever it waits for', () => {
    expect(holdMoveNote({ stage: 'control_officer', stage_label: 'ממתין לרמ"ד תו"ב' })).toContain('נשארת באותו שלב: ממתין לרמ"ד תו"ב');
    expect(holdMoveNote({ stage: 'approver', stage_label: 'ממתין לאישור סופי' })).toContain('נשארת באותו שלב: ממתין לאישור סופי');
  });
});
describe('the station of a status', () => {
  it('sends a new request to the רמ"ד תו"ב on הובלות and מזון מחוץ ליחידה, and to the decision on every other domain', () => {
    expect([8, 10].map((type) => stationOf(1, type))).toEqual(['control_officer', 'control_officer']);
    expect([1, 2, 3, 4, 11, 13].map((type) => stationOf(1, type))).toEqual(Array(6).fill('approver'));
  });
  it('decides at one station, also a request of the old route', () => {
    expect([17, 18, 15, 16, 2, 14, 20].map((status) => stationOf(status, 8))).toEqual(Array(7).fill('approver'));
    expect([3, 4, 5, 6, 7].map((status) => stationOf(status, 8))).toEqual(['realization', 'closed', 'closed', 'closed', 'closed']);
  });
  it('keeps a wait where it was sent out from', () => {
    expect([8, 9, 10, 19].map((status) => stationOf(status, 8, 1))).toEqual(Array(4).fill('control_officer'));
    expect([8, 9, 10, 19].map((status) => stationOf(status, 8, 17))).toEqual(Array(4).fill('approver'));
    expect([stationOf(19, 13, 1), stationOf(19, 13), stationOf(19, 10)]).toEqual(['approver', 'approver', 'control_officer']);
  });
});
describe('a request to cancel', () => {
  it('is status 20 alone, and it is no hold: it waits for an answer', () => {
    expect([20, '20'].map(isCancellationRequest)).toEqual([true, true]);
    expect([6, 15, 19, null, undefined].some(isCancellationRequest)).toBe(false);
    expect(isHoldStatus(20)).toBe(false);
  });
});

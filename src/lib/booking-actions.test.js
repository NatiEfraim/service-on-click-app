import { describe, expect, it } from 'vitest';
import { actionBlock, bookingActions, CONFLICT_BLOCK_REASON, hasOpenConflict, orderedActions } from './booking-actions';
const action = (status_id) => ({ status_id, label: String(status_id), comment_required: status_id === 4 });

describe('bookingActions', () => {
  it('shows final approval and rejection as the two quick actions for senior roles', () => {
    const actions = [17, 18, 8, 9, 10, 3, 4].map(action);
    const result = bookingActions(actions);
    expect(result.slice(0, 2).map((a) => a.status_id)).toEqual([3, 4]);
    expect(result[1]).toBe(actions[6]);
    expect(result[1].comment_required).toBe(true);
    expect(result.map((a) => a.status_id)).toEqual([3, 4, 17, 18, 8, 9, 10]);
    expect(actions.map((a) => a.status_id)).toEqual([17, 18, 8, 9, 10, 3, 4]);
  });
  it('keeps vice approver takeover and hold actions without granting final decisions', () => {
    const actions = [15, 16, 8, 9, 10].map(action);
    expect(bookingActions(actions)).toBe(actions);
  });
  it('does not hide an intermediate action if only final approval is available', () => {
    expect(bookingActions([15, 16, 8, 3].map(action)).map((a) => a.status_id)).toEqual([3, 15, 16, 8]);
  });
  it('keeps completion, cancellation and closed bookings intact', () => {
    expect(bookingActions([5, 7].map(action)).map((a) => a.status_id)).toEqual([5, 7]);
    expect(bookingActions([])).toEqual([]);
  });
});

describe('orderedActions', () => {
  it('leaves the two answers to a request to cancel as the API gives them: to return to 3 is no final approval', () => {
    const booking = { booking_type_id: 11, status_id: 20, actions: [6, 3].map(action) };
    expect(orderedActions(booking).map((a) => a.status_id)).toEqual([6, 3]);
    expect(orderedActions({ ...booking, status_id: 15 }).map((a) => a.status_id)).toEqual([3, 6]);
  });
});

describe('actionBlock', () => {
  const ready = { status_id: 3, enabled: true };
  it('leaves a move enabled when nothing blocks it', () => {
    expect(actionBlock({ sync: { open_conflict: null } }, ready)).toEqual({ disabled: false, tip: undefined });
  });
  it('keeps the API reason for a move that is not ready', () => {
    expect(actionBlock({}, { status_id: 3, enabled: false, disabled_reason: 'no handler' })).toEqual({ disabled: true, tip: 'no handler' });
  });
  it('blocks every move while a conflict is open, on the screen and in the list', () => {
    for (const booking of [{ sync: { open_conflict: { id: 1 } } }, { has_conflict: true }, { sync_state: 'conflict' }]) {
      expect(hasOpenConflict(booking)).toBe(true);
      expect(actionBlock(booking, ready)).toEqual({ disabled: true, tip: CONFLICT_BLOCK_REASON });
    }
  });
});

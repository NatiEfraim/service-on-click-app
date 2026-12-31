import { describe, expect, it } from 'vitest';
import { hoursUntilNext, isSlowStage, SLOW_STAGE_HOURS, stageTimes } from './stageTimes';

describe('stageTimes', () => {
  const history = [
    { status_id: 1, status_label: 'נפתחה', occurred_at: '2026-12-01T08:00:00Z', actor_name: 'דנה' },
    { status_id: 2, status_label: 'אושרה', occurred_at: '2026-12-04T08:00:00Z', source: 'system' },
    { status_id: 3, status_label: 'בביצוע', occurred_at: '2026-12-04T10:00:00Z' },
  ];
  const now = Date.parse('2026-12-04T13:00:00Z');

  it('measures each stage until the next one, the current until now', () => {
    const stages = stageTimes(history, { now });
    expect(stages.map((s) => s.hours)).toEqual([72, 2, 3]);
    expect(stages.map((s) => s.actor)).toEqual(['דנה', 'המערכת', '']);
    expect(stages[2].current).toBe(true);
  });
  it('marks stages over the fixed limit slow', () => {
    expect(stageTimes(history, { now }).map((s) => s.slow)).toEqual([true, false, false]);
    expect(isSlowStage(SLOW_STAGE_HOURS)).toBe(false);
    expect(isSlowStage(SLOW_STAGE_HOURS + 0.1)).toBe(true);
    expect(isSlowStage(null)).toBe(false);
  });
  it('gives a closed request no running stage, and sorts out-of-order entries', () => {
    const stages = stageTimes([...history].reverse(), { now, closed: true });
    expect(stages[0].label).toBe('נפתחה');
    expect(stages[2]).toMatchObject({ hours: null, current: false, slow: false });
  });
  it('merges repeated statuses and drops status-less entries, so a split stage is still slow', () => {
    const split = [
      { status_id: 1, status_label: 'נפתחה', occurred_at: '2026-12-01T00:00:00Z', actor_name: 'דנה' },
      { status_id: 1, status_label: 'נפתחה', occurred_at: '2026-12-03T00:00:00Z', actor_name: 'יוסי' },
      { status_id: null, occurred_at: '2026-12-04T00:00:00Z' },
      { status_id: 2, status_label: 'אושרה', occurred_at: '2026-12-05T00:00:00Z' },
    ];
    const stages = stageTimes(split, { now: Date.parse('2026-12-05T01:00:00Z') });
    expect(stages).toHaveLength(2);
    expect(stages[0]).toMatchObject({ hours: 96, actor: 'דנה', slow: true });
  });
  it('tells how long each entry lasted, and nothing for the last one', () => {
    expect(history.map((entry, index) => hoursUntilNext(history, index))).toEqual([72, 2, null]);
  });
  it('copes with missing history', () => {
    expect(stageTimes(undefined)).toEqual([]);
  });
});

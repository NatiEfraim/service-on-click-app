import { describe, expect, it } from 'vitest';

import { DEFAULT_TARGET_HOURS, isWholeWay, measuredText, rangesOf, rangeText, targetOf, targetText } from './targets';

const row = (from_stage, to_stage, target_hours, extra = {}) => ({ booking_type_id: 13, from_stage, to_stage, form_field_id: null, option_field_id: null, choice_label: null, target_hours, warn_ratio: 0.8, ...extra });

describe('the names of a range', () => {
  it('says from which station to which station', () => {
    expect(rangeText({ from_stage: 'received', to_stage: 'closed' })).toBe('מ"התקבלה" עד "סגירה"');
    expect(rangeText({ from_stage: 'received', to_stage: 'approver' })).toBe('מ"התקבלה" עד "החלטה"');
    expect(rangeText({ from_stage: 'approver', to_stage: 'realization' })).toBe('מ"החלטה" עד "מימוש"');
    expect(rangeText({ from_stage: 'realization', to_stage: 'closed' })).toBe('מ"מימוש" עד "סגירה"');
    expect([isWholeWay({ from_stage: 'received', to_stage: 'closed' }), isWholeWay({ from_stage: 'received', to_stage: 'realization' })]).toEqual([true, false]);
  });
});

describe('measuredText', () => {
  it('says in words from which event to which event the time is counted', () => {
    expect(measuredText({ from_stage: 'received', to_stage: 'closed' })).toBe('הזמן נספר מפתיחת הקריאה ועד סגירת הקריאה.');
    expect(measuredText({ from_stage: 'received', to_stage: 'approver' })).toBe('הזמן נספר מפתיחת הקריאה ועד תשובת רמ"ד תו"ב.');
    expect(measuredText({ from_stage: 'approver', to_stage: 'realization' })).toBe('הזמן נספר מתשובת רמ"ד תו"ב ועד החלטה סופית.');
    expect(measuredText({ from_stage: 'realization', to_stage: 'closed' })).toBe('הזמן נספר מאישור סופי ועד סגירת הקריאה.');
  });
});

describe('rangesOf (the targets of a domain, one line for each range)', () => {
  it('puts the sub-choices beside the target of the whole domain', () => {
    const plumbing = row('received', 'realization', 4, { form_field_id: 92, choice_label: 'אינסטלציה' });
    const ranges = rangesOf([row('received', 'realization', 72), plumbing, row('received', 'closed', 96)]);
    expect(ranges.map((range) => [range.to_stage, range.domain?.target_hours, range.choices])).toEqual([['realization', 72, [plumbing]], ['closed', 96, []]]);
  });

  it('has a range with sub-choices alone, and nothing without targets', () => {
    const [only] = rangesOf([row('received', 'closed', 10, { option_field_id: 1, choice_label: 'משימה' })]);
    expect([only.domain, only.choices.length]).toEqual([null, 1]);
    expect(rangesOf([])).toEqual([]);
  });
});

describe('targetOf (what the bar of a request measures)', () => {
  it('is the target the server chose for the stage the request is in', () => {
    const target = { from_stage: 'received', to_stage: 'realization', choice_label: 'חשמל', target_hours: 8, warn_ratio: 0.5, elapsed_hours: 9 };
    expect(targetOf({ stage: 'approver', target, overdue: true, has_targets: true, total_age_hours: 30 })).toEqual({ ...target, is_default: false, overdue: true });
  });

  it('is the default, from the opening to the closing, only on a domain without targets', () => {
    expect(targetOf({ stage: 'approver', target: null, has_targets: false, total_age_hours: 60 })).toMatchObject({ target_hours: DEFAULT_TARGET_HOURS, elapsed_hours: 60, is_default: true, overdue: true });
    expect(targetOf({ stage: 'realization', target: null, has_targets: true, total_age_hours: 60 })).toBeNull();
  });

  it('measures nothing on a closed request', () => {
    expect(targetOf({ stage: 'closed', target: null, has_targets: false, total_age_hours: 60 })).toBeNull();
  });
});

describe('targetText', () => {
  it('tells how much of the time is used, and of which target', () => {
    const target = { from_stage: 'received', to_stage: 'closed', choice_label: null, target_hours: 48, elapsed_hours: 5, is_default: false };
    expect(targetText(target)).toBe('5 שעות מתוך יעד 2 ימים');
    expect(targetText({ ...target, is_default: true })).toBe('5 שעות מתוך יעד 2 ימים (ברירת מחדל)');
    expect(targetText({ ...target, to_stage: 'realization', target_hours: 8, choice_label: 'חשמל' })).toBe('מ"התקבלה" עד "מימוש": 5 שעות מתוך יעד 8 שעות (חשמל)');
  });
});

import { describe, expect, it } from 'vitest';

import { choiceKey, draftOf, draftProblem, endStagesAfter, filledCount, nextRange, questionsOf, targetBody, timeOf } from './target-form';

const WHOLE = { from_stage: 'received', to_stage: 'closed' };
const DECISION = { from_stage: 'received', to_stage: 'realization' };
const ELECTRICITY = { form_field_id: 89, option_field_id: null, label: 'חשמל' };
const PLUMBING = { form_field_id: 92, option_field_id: null, label: 'אינסטלציה' };
const row = (range, target_hours, choice = null, warn_ratio = 0.8) => ({ ...range, form_field_id: choice?.form_field_id ?? null, option_field_id: choice?.option_field_id ?? null, choice_label: choice?.label ?? null, target_hours, warn_ratio });
const construction = (targets = []) => ({ booking_type_id: 13, from_stages: ['received', 'realization'], to_stages: ['realization', 'closed'], questions: [{ label: 'סוג תקלה', choices: [ELECTRICITY, PLUMBING] }], targets });
const transport = (targets = []) => ({ booking_type_id: 8, from_stages: ['received', 'approver', 'realization'], to_stages: ['approver', 'realization', 'closed'], questions: [], targets });

describe('the stages of a target', () => {
  it('ends only after it starts', () => {
    expect(['received', 'approver', 'realization'].map((from) => endStagesAfter(transport(), from))).toEqual([['approver', 'realization', 'closed'], ['realization', 'closed'], ['closed']]);
    expect(endStagesAfter(construction(), 'realization')).toEqual(['closed']);
  });

  it('offers for a new target the whole way first, then a range that has none yet', () => {
    expect(nextRange(construction())).toEqual(WHOLE);
    expect(nextRange(construction([row(WHOLE, 48)]))).toEqual(DECISION);
    expect(nextRange(construction([row(WHOLE, 48), row(DECISION, 24), row({ from_stage: 'realization', to_stage: 'closed' }, 24)]))).toEqual(WHOLE);
  });
});

describe('what the window opens with', () => {
  it('writes full days as days, and other times as hours', () => {
    expect([timeOf(48), timeOf(8), timeOf(30), timeOf(null)]).toEqual([{ value: '2', unit: 'd' }, { value: '8', unit: 'h' }, { value: '30', unit: 'h' }, { value: '', unit: 'd' }]);
  });

  it('suggests the default only for the first target of a domain, on the whole way', () => {
    expect(draftOf(construction(), WHOLE).time).toEqual({ value: '2', unit: 'd' });
    expect(draftOf(construction(), DECISION).time.value).toBe('');
    expect(draftOf(construction([row(DECISION, 24)]), WHOLE).time.value).toBe('');
  });

  it('shows the saved times of the range, its sub-choices and its early warning', () => {
    const form = construction([row(DECISION, 72, null, 0.5), row(DECISION, 4, PLUMBING, 0.5), row(WHOLE, 96)]);
    expect(draftOf(form, DECISION)).toEqual({ time: { value: '3', unit: 'd' }, warnPercent: '50', choices: { 'field:92': { value: '4', unit: 'h' } } });
    expect(filledCount(form.questions[0], draftOf(form, DECISION))).toBe(1);
  });

  it('still lists a sub-choice with a target after it was switched off in the form', () => {
    const closed = { form_field_id: null, option_field_id: 7, label: 'נופש קבע' };
    const questions = questionsOf(construction([row(WHOLE, 10, closed), row(WHOLE, 5, PLUMBING), { ...row(WHOLE, 3, { form_field_id: 500, label: null }) }]));
    expect(questions.map((question) => question.choices.map(choiceKey))).toEqual([['field:89', 'field:92'], ['option:7']]);
    expect(questionsOf(construction())).toHaveLength(1);
  });
});

describe('draftProblem', () => {
  const draft = (patch) => ({ time: { value: '3', unit: 'd' }, warnPercent: '80', choices: {}, ...patch });
  const empty = { value: '', unit: 'd' };

  it('passes a target for the whole domain, for a sub-choice alone, and an emptied target that was saved', () => {
    expect(draftProblem(construction(), WHOLE, draft())).toBeNull();
    expect(draftProblem(construction(), WHOLE, draft({ time: empty, choices: { 'field:92': { value: '4', unit: 'h' } } }))).toBeNull();
    expect(draftProblem(construction([row(WHOLE, 48)]), WHOLE, draft({ time: empty }))).toBeNull();
  });

  it('asks for a time when nothing was filled and nothing is saved', () => {
    expect(draftProblem(construction([row(WHOLE, 48)]), DECISION, draft({ time: empty, choices: { 'field:92': empty } }))).toContain('יש להזין יעד');
  });

  it('names the sub-choice whose time is wrong, and checks the warning', () => {
    expect(draftProblem(construction(), WHOLE, draft({ choices: { 'field:92': { value: '200', unit: 'd' } } }))).toBe('אינסטלציה: יעד הטיפול יכול להיות עד 180 ימים.');
    expect(draftProblem(construction(), WHOLE, draft({ warnPercent: '' }))).toContain('אחוז התראה');
  });
});

describe('targetBody (what is sent)', () => {
  it('sends the range, the hours, and every filled sub-choice', () => {
    const draft = { time: { value: '3', unit: 'd' }, warnPercent: '75', choices: { 'field:89': { value: '8', unit: 'h' }, 'field:92': { value: '', unit: 'h' } } };
    expect(targetBody(construction(), DECISION, draft)).toEqual({ booking_type_id: 13, ...DECISION, target_hours: 72, warn_ratio: 0.75, choices: [{ form_field_id: 89, option_field_id: null, target_hours: 8 }] });
  });

  it('removes the target of the range when everything is empty, whatever the warning says', () => {
    expect(targetBody(construction([row(WHOLE, 48)]), WHOLE, { time: { value: '', unit: 'd' }, warnPercent: '', choices: {} })).toEqual({ booking_type_id: 13, ...WHOLE, target_hours: null, warn_ratio: 0.8, choices: [] });
  });

  it('keeps the warning of a target that has sub-choices alone', () => {
    const body = targetBody(construction(), WHOLE, { time: { value: '', unit: 'd' }, warnPercent: '60', choices: { 'field:92': { value: '1', unit: 'd' } } });
    expect([body.target_hours, body.warn_ratio, body.choices[0].target_hours]).toEqual([null, 0.6, 24]);
  });
});

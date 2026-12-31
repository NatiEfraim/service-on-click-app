import { DEFAULT_TARGET_HOURS, DEFAULT_WARN_RATIO, isWholeWay, rangeKey, rangesOf, WHOLE_WAY } from '@/lib/targets';
import { targetWarningRatio, validateTargetInput } from './validation';

const EMPTY_TIME = { value: '', unit: 'd' };

export const timeOf = (hours) => {
  if (hours == null) return EMPTY_TIME;
  return hours % 24 === 0 ? { value: String(hours / 24), unit: 'd' } : { value: String(hours), unit: 'h' };
};

const isFilled = (time) => Boolean(time) && time.value.trim() !== '';

const hoursOf = (time) => (isFilled(time) ? Number(time.value) * (time.unit === 'd' ? 24 : 1) : null);

export const choiceKey = ({ form_field_id: field, option_field_id: option }) => (field != null ? `field:${field}` : `option:${option}`);

export const endStagesAfter = ({ from_stages: starts, to_stages: ends }, from) => ends.slice(Math.max(0, starts.indexOf(from)));

export function nextRange(form) {
  const saved = new Set(form.targets.map(rangeKey));
  const all = [WHOLE_WAY, ...form.from_stages.flatMap((from) => endStagesAfter(form, from).map((to) => ({ from_stage: from, to_stage: to })))];
  return all.find((range) => !saved.has(rangeKey(range))) ?? WHOLE_WAY;
}

export function questionsOf({ questions, targets }) {
  const offered = new Set(questions.flatMap((question) => question.choices).map(choiceKey));
  const closed = new Map();
  for (const { form_field_id: field, option_field_id: option, choice_label: label } of targets) {
    const choice = { form_field_id: field, option_field_id: option, label };
    if (label && !offered.has(choiceKey(choice))) closed.set(choiceKey(choice), choice);
  }
  return closed.size ? [...questions, { label: 'בחירות שאינן פעילות בטופס', choices: [...closed.values()] }] : questions;
}

export const filledCount = (question, draft) => question.choices.filter((choice) => isFilled(draft.choices[choiceKey(choice)])).length;

export function draftOf(form, range) {
  const saved = rangesOf(form.targets).find((item) => rangeKey(item) === rangeKey(range));
  const firstTarget = !form.targets.length && isWholeWay(range);
  const warnRatio = (saved?.domain ?? saved?.choices[0])?.warn_ratio ?? DEFAULT_WARN_RATIO;
  return {
    time: timeOf(saved?.domain?.target_hours ?? (firstTarget ? DEFAULT_TARGET_HOURS : null)),
    warnPercent: String(Math.round(warnRatio * 10000) / 100),
    choices: Object.fromEntries((saved?.choices ?? []).map((row) => [choiceKey(row), timeOf(row.target_hours)])),
  };
}

const filledTimes = (questions, draft) => [
  ...(isFilled(draft.time) ? [{ label: '', time: draft.time }] : []),
  ...questions.flatMap((question) => question.choices).filter((choice) => isFilled(draft.choices[choiceKey(choice)])).map((choice) => ({ label: `${choice.label}: `, time: draft.choices[choiceKey(choice)], choice })),
];

export function draftProblem(form, range, draft) {
  const filled = filledTimes(questionsOf(form), draft);
  if (!filled.length) return form.targets.some((row) => rangeKey(row) === rangeKey(range)) ? null : 'יש להזין יעד לכל התחום, או לפחות לאחת הבחירות.';
  for (const { label, time } of filled) {
    const problem = validateTargetInput(time.value.trim(), time.unit, draft.warnPercent);
    if (problem) return `${label}${problem}`;
  }
  return null;
}

export function targetBody(form, { from_stage: from, to_stage: to }, draft) {
  const filled = filledTimes(questionsOf(form), draft);
  return {
    booking_type_id: form.booking_type_id,
    from_stage: from,
    to_stage: to,
    target_hours: hoursOf(draft.time),
    warn_ratio: targetWarningRatio(filled.length ? hoursOf(filled[0].time) : null, draft.warnPercent, DEFAULT_WARN_RATIO),
    choices: filled.filter(({ choice }) => choice).map(({ choice, time }) => ({ form_field_id: choice.form_field_id, option_field_id: choice.option_field_id, target_hours: hoursOf(time) })),
  };
}

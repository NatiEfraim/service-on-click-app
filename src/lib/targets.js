import { fmtHours } from './format';

export const DEFAULT_TARGET_HOURS = 48;
export const DEFAULT_WARN_RATIO = 0.8;

export const WHOLE_WAY = { from_stage: 'received', to_stage: 'closed' };

const STATION_NAME = { received: 'התקבלה', approver: 'החלטה', realization: 'מימוש', closed: 'סגירה' };
const START_MOMENT = { received: 'פתיחת הקריאה', approver: 'תשובת רמ"ד תו"ב', realization: 'אישור סופי' };
const END_MOMENT = { approver: 'תשובת רמ"ד תו"ב', realization: 'החלטה סופית', closed: 'סגירת הקריאה' };

export const stationName = (stage) => STATION_NAME[stage] ?? stage;
export const startMoment = (stage) => START_MOMENT[stage] ?? stationName(stage);
export const measuredText = ({ from_stage: from, to_stage: to }) => `הזמן נספר מ${startMoment(from)} ועד ${END_MOMENT[to] ?? stationName(to)}.`;

export const rangeKey = ({ from_stage: from, to_stage: to }) => `${from}:${to}`;
export const isWholeWay = (range) => rangeKey(range) === rangeKey(WHOLE_WAY);
export const rangeText = ({ from_stage: from, to_stage: to }) => `מ"${stationName(from)}" עד "${stationName(to)}"`;

const isOfAChoice = (row) => row.form_field_id != null || row.option_field_id != null;

export function rangesOf(targets) {
  const ranges = new Map();
  for (const row of targets) {
    const key = rangeKey(row);
    if (!ranges.has(key)) ranges.set(key, { from_stage: row.from_stage, to_stage: row.to_stage, domain: null, choices: [] });
    if (isOfAChoice(row)) ranges.get(key).choices.push(row);
    else ranges.get(key).domain = row;
  }
  return [...ranges.values()];
}

export function targetOf(booking) {
  if (booking.stage === 'closed') return null;
  if (booking.target) return { ...booking.target, is_default: false, overdue: Boolean(booking.overdue) };
  if (booking.has_targets) return null;
  const elapsed = booking.total_age_hours ?? booking.stage_age_hours ?? 0;
  return { ...WHOLE_WAY, choice_label: null, target_hours: DEFAULT_TARGET_HOURS, warn_ratio: DEFAULT_WARN_RATIO, elapsed_hours: elapsed, is_default: true, overdue: elapsed > DEFAULT_TARGET_HOURS };
}

export function targetText(target) {
  const about = target.is_default ? ' (ברירת מחדל)' : target.choice_label ? ` (${target.choice_label})` : '';
  const progress = `${fmtHours(target.elapsed_hours)} מתוך יעד ${fmtHours(target.target_hours)}${about}`;
  return isWholeWay(target) ? progress : `${rangeText(target)}: ${progress}`;
}

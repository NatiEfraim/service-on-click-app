import { fmtDate } from '@/lib/format';

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDay(value) {
  const match = DAY_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isWeekend(day) {
  const match = DAY_PATTERN.exec(day);
  if (!match) return false;
  const weekday = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).getUTCDay();
  return weekday === 5 || weekday === 6;
}

export function normalizeDays(days) {
  return [...new Set(days)].sort();
}

export function sameDays(a, b) {
  const left = normalizeDays(a);
  const right = normalizeDays(b);
  return left.length === right.length && left.every((day, index) => day === right[index]);
}

export function dayError(day, current) {
  if (!day) return 'יש לבחור תאריך';
  if (!isValidDay(day)) return 'התאריך אינו תקין';
  if (current.includes(day)) return 'התאריך כבר ברשימה';
  if (isWeekend(day)) return 'לא ניתן לחסום יום שישי או שבת - הזמנות אינן נקבעות בהם ממילא';
  return null;
}

const weekday = new Intl.DateTimeFormat('he-IL', { weekday: 'short' });

export function fmtDay(day) {
  if (!isValidDay(day)) return day;
  const [year, month, date] = day.split('-').map(Number);
  return `${weekday.format(new Date(year, month - 1, date))}, ${fmtDate(day)}`;
}

import { describe, expect, it } from 'vitest';
import { dmyToIso, domainsText, fmtAgo, fmtDate, fmtDateTime, fmtHours, fmtLongHours, hoursText, initials, joinShort, minutesText, parseServerDate, peopleText, toDayString } from './format';

describe('parseServerDate', () => {
  it('reads the audit log timestamp (no zone) as UTC, not local time', () => {
    expect(parseServerDate('2026-11-01 14:16:15.038910').toISOString()).toBe('2026-11-01T14:16:15.038Z');
    expect(parseServerDate('2026-11-01 14:16:15').toISOString()).toBe('2026-11-01T14:16:15.000Z');
  });

  it('keeps an ISO timestamp with an offset exactly as given', () => {
    expect(parseServerDate('2026-11-01T14:16:15+00:00').toISOString()).toBe('2026-11-01T14:16:15.000Z');
    expect(parseServerDate('2026-11-01T16:16:15+02:00').toISOString()).toBe('2026-11-01T14:16:15.000Z');
  });

  it('treats a bare date as a calendar day in local time', () => {
    const day = parseServerDate('2026-12-05');
    expect([day.getFullYear(), day.getMonth() + 1, day.getDate(), day.getHours()]).toEqual([2026, 12, 5, 0]);
  });

  it('reads the day/month/year the server sends for my bookings, day first', () => {
    const day = parseServerDate('05/12/2026');
    expect([day.getFullYear(), day.getMonth() + 1, day.getDate(), day.getHours()]).toEqual([2026, 12, 5, 0]);
  });
});

describe('fmtDate', () => {
  it('writes DD/MM/YYYY whatever shape the server sent', () => {
    expect(fmtDate('2026-12-13T07:19:00.000000Z')).toBe('13/12/2026');
    expect(fmtDate('13/12/2026')).toBe('13/12/2026');
    expect(fmtDate('05/12/2026')).toBe('05/12/2026');
    expect(fmtDate('2026-12-05')).toBe('05/12/2026');
    expect(fmtDate(null)).toBe('—');
  });
});

describe('fmtDateTime', () => {
  it('writes DD/MM/YYYY and the time on a 24 hour clock', () => {
    expect(fmtDateTime(new Date(2026, 11, 17, 8, 23))).toBe('17/12/2026, 08:23');
    expect(fmtDateTime(new Date(2026, 0, 5, 0, 5))).toBe('05/01/2026, 00:05');
    expect(fmtDateTime(new Date(2026, 0, 5, 18, 40))).toBe('05/01/2026, 18:40');
    expect(fmtDateTime(null)).toBe('—');
  });
});

describe('durations', () => {
  it('picks minutes, hours or days by size', () => {
    expect(fmtHours(0.5)).toBe('30 דקות');
    expect(fmtHours(3.34)).toBe('3.3 שעות');
    expect(fmtHours(72)).toBe('3 ימים');
    expect(fmtHours(null)).toBe('—');
  });

  it('uses whole hours below two days on the dashboard', () => {
    expect(fmtLongHours(36)).toBe('36 שעות');
    expect(fmtLongHours(96)).toBe('4 ימים');
  });

  it('says how long ago', () => {
    const now = Date.parse('2026-11-01T12:00:00Z');
    expect(fmtAgo('2026-11-01T11:59:40Z', now)).toBe('עכשיו');
    expect(fmtAgo('2026-11-01T11:30:00Z', now)).toBe('לפני 30 דקות');
    expect(fmtAgo('2026-11-01T06:00:00Z', now)).toBe('לפני 6 שעות');
    expect(fmtAgo('2026-10-25T12:00:00Z', now)).toBe('לפני 7 ימים');
  });

  it('writes hours and minutes in words, one of them in the singular', () => {
    expect([hoursText(0), hoursText(1), hoursText(167)]).toEqual(['0 שעות', 'שעה', '167 שעות']);
    expect([minutesText(1), minutesText(45)]).toEqual(['דקה', '45 דקות']);
    expect(fmtLongHours(1)).toBe('שעה');
    expect(fmtAgo('2026-11-01T11:00:00Z', Date.parse('2026-11-01T12:00:00Z'))).toBe('לפני שעה');
  });

  it('never shortens a unit of time', () => {
    const shown = [0, 0.02, 0.5, 1, 3.34, 47.9, 48, 500].flatMap((hours) => [fmtHours(hours), fmtLongHours(hours)]);
    for (const text of shown) expect(text).not.toMatch(/['׳]/);
  });
});

describe('small helpers', () => {
  it('names a few things and counts the rest', () => {
    expect(joinShort(['א', 'ב', 'ג'])).toBe('א, ב, ג');
    expect(joinShort(['א', 'ב', 'ג', 'ד', 'ה'])).toBe('א, ב, ג ועוד 2');
    expect(joinShort(['א', 'ב', 'ג'], 2)).toBe('א, ב ועוד 1');
    expect([domainsText(['בינוי']), domainsText(['א', 'ב', 'ג'])]).toEqual(['בינוי', '3 תחומים']);
  });

  it('counts people, one of them in the singular', () => {
    expect([peopleText(0), peopleText(1), peopleText(12)]).toEqual(['0 אנשים', 'אדם אחד', '12 אנשים']);
  });

  it('turns the server date d/m/Y into Y-m-d', () => {
    expect(dmyToIso('01/11/2026')).toBe('2026-11-01');
    expect(dmyToIso('5/3/2026')).toBe('2026-03-05');
    expect(dmyToIso('2026-11-01')).toBe('2026-11-01');
  });

  it('formats a local day as Y-m-d', () => {
    expect(toDayString(new Date(2026, 0, 9))).toBe('2026-01-09');
  });

  it('takes the first letters of the first two words', () => {
    expect(initials('רועי סחייק')).toBe('רס');
    expect(initials('  ')).toBe('');
    expect(initials(null)).toBe('');
  });
});

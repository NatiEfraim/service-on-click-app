import { describe, expect, it } from 'vitest';
import { exportLines, importLines, importSucceeded, orgLines } from './results';

const texts = (lines) => lines.map((line) => line.text);
const tones = (lines) => lines.map((line) => line.tone);

describe('exportLines', () => {
  it('explains when bucket status exports are disabled inside the result', () => {
    const lines = exportLines({ enabled: true, channel: 'bucket', result: { enabled: false } }, 'הזמנות', 'bookings');
    expect(texts(lines).join(' ')).toContain('EXPORT_JSON_ENABLED=false');
    expect(tones(lines)).not.toContain('ok');
  });
  it('reports a send with its channel, count, file and marked rows', () => {
    const lines = exportLines({ enabled: true, channel: 'ftp', result: { destination: 'FTP folder /x/', built: { written: true, records: 4, in_file: 31, file: 'f.json' }, file: 'f.json', marked: 4, errors: [] } }, 'הגדרות', 'records');
    expect(texts(lines)[0]).toBe('מסלול: ייצוא דרך FTP');
    expect(texts(lines)).toContain('נשלחו 4 הגדרות בקובץ f.json.');
    expect(tones(lines)).not.toContain('bad');
  });
  it('treats an unchanged file as a notice, not an error', () => {
    const lines = exportLines({ enabled: true, channel: 'ftp', result: { built: { written: false, reason: 'unchanged' }, file: 'f.json', marked: 0, errors: [] } }, 'הזמנות', 'bookings');
    expect(tones(lines)).not.toContain('bad');
    expect(texts(lines).join(' ')).toContain('שליחה בכפייה');
  });
  it('says the FTP is off when the hatch is disabled', () => {
    expect(texts(exportLines({ enabled: false }, 'הזמנות', 'bookings'))[0]).toContain('ה-bucket');
  });
  it('reads the booking-status bucket export and its busy notice', () => {
    expect(tones(exportLines({ enabled: true, channel: 'bucket', result: { enabled: true, status: {}, values: {}, config: {} } }, 'הזמנות', 'bookings'))).toContain('ok');
    expect(texts(exportLines({ enabled: true, channel: 'bucket', result: { busy: true } }, 'הזמנות', 'bookings')).join(' ')).toContain('נסו שוב');
  });
  it('shows errors in red and says the flags were kept', () => {
    const lines = exportLines({ enabled: true, channel: 'ftp', result: { built: { written: true, users: 2 }, marked: 0, errors: ['ftp down'] } }, 'משתמשים', 'users');
    expect(lines.at(-1)).toEqual({ tone: 'bad', text: 'ftp down' });
  });
});

describe('importLines', () => {
  it('ok and ran: success', () => {
    const data = { ok: true, ran: true, channel: 'bucket' };
    expect(tones(importLines(data))).toEqual(['info', 'ok']);
    expect(importSucceeded(data)).toBe(true);
  });
  it('ran false: a soft notice', () => {
    expect(tones(importLines({ ok: true, ran: false, channel: 'ftp' }))).toEqual(['info', 'info']);
    expect(importSucceeded({ ok: true, ran: false })).toBe(false);
  });
  it('ok false (HTTP 500): the error as returned', () => {
    const lines = importLines({ ok: false, error: '1 of 2 EXPORT_BOOKING files failed or still wait, see the log.', channel: 'ftp' });
    expect(lines[1]).toEqual({ tone: 'bad', text: '1 of 2 EXPORT_BOOKING files failed or still wait, see the log.' });
  });
  it('no body at all: a server error', () => {
    expect(tones(importLines(undefined))).toEqual(['bad']);
  });
});

describe('orgLines', () => {
  const run = (built) => texts(orgLines({ enabled: true, channel: 'ftp', result: { built, file: 'o.json', marked: 9, errors: [] } }));
  it('reports units and their departments when written', () => {
    const lines = run({ written: true, units: 3, departments: 8, in_file: 4 });
    expect(lines).toContain('נשלחו 3 יחידות בקובץ o.json.');
    expect(lines).toContain('בקובץ של היום: 4 יחידות.');
    expect(lines).toContain('כולל 8 מחלקות.');
    expect(lines).toContain('סומנו כנשלחו: 9 (יחידות ומחלקות).');
  });
  it('uses the singular for one unit and one department', () => {
    const lines = run({ written: true, units: 1, departments: 1, in_file: 1 });
    expect(lines).toContain('נשלחה יחידה אחת בקובץ o.json.');
    expect(lines).toContain('בקובץ של היום: יחידה אחת.');
    expect(lines).toContain('כולל מחלקה אחת.');
  });
  it('one unit with 8 departments', () => {
    const lines = run({ written: true, units: 1, departments: 8, in_file: 4 });
    expect(lines).toContain('נשלחה יחידה אחת בקובץ o.json.');
    expect(lines).toContain('כולל 8 מחלקות.');
  });
  it('nothing waiting has no departments line', () => {
    const lines = run({ written: false, reason: 'nothing_waiting' });
    expect(lines).toContain('אין יחידות בהמתנה.');
    expect(lines.join(' ')).not.toContain('כולל');
  });
  it('other cards keep their plural wording for one', () => {
    expect(texts(exportLines({ result: { built: { written: true, users: 1 } } }, 'משתמשים', 'users'))).toContain('נשלחו 1 משתמשים.');
  });
});

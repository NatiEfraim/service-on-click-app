import { describe, expect, it } from 'vitest';
import { uploadLines, uploadProblem, uploadSetProblem } from './results';

const file = (name, size = 10) => ({ name, size });

describe('hatch upload', () => {
  it('checks extension, prefix and size per kind', () => {
    expect(uploadProblem('bookings', file('SrvOnClick_b2r_export_bookings_1.json'))).toBeNull();
    expect(uploadProblem('bookings', file('x.json'))).toBe('שם הקובץ אינו בתבנית של הצוהר');
    expect(uploadProblem('files', file('files.zip'))).toBeNull();
    expect(uploadProblem('files', file('notes.txt'))).toBe('סוג קובץ לא נתמך');
    expect(uploadProblem('files', file('SrvOnClickFiles_a.png', 51 * 1024 * 1024))).toBe('הקובץ גדול מ-50MB');
  });

  it('limits the whole set', () => {
    expect(uploadSetProblem(Array.from({ length: 51 }, (_, i) => file(`f${i}`)))).toMatch('50');
    expect(uploadSetProblem([file('a')])).toBeNull();
  });

  it('groups the answer by zip and shows the server reasons as they are', () => {
    const lines = uploadLines({
      ok: true, ran: true,
      accepted: [{ name: 'files.zip', from_zip: null }, { name: 'SrvOnClickFiles_a.jpeg', from_zip: 'files.zip' }],
      rejected: [{ name: 'notes.txt', from_zip: 'files.zip', reason: 'סוג קובץ לא נתמך' }],
    });
    expect(lines.map((l) => l.text)).toEqual([
      'מתוך files.zip: נקלטו 1 קבצים - SrvOnClickFiles_a.jpeg',
      'מתוך files.zip: לא נקלטו 1 - notes.txt: סוג קובץ לא נתמך',
      'הייבוא הסתיים בהצלחה.',
    ]);
  });

  it('says nothing was imported when every file was turned away', () => {
    expect(uploadLines({ ok: true, ran: false, accepted: [], rejected: [] }).at(-1).text).toBe('אף קובץ לא נקלט, ולכן לא בוצע ייבוא.');
  });
});

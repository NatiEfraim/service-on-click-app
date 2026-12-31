import { describe, expect, it } from 'vitest';

import { handlesType } from '@/lib/nav';
import { noActionText } from './noActionText';

const waiting = { stage: 'approver', stage_label: 'ממתין לאישור', booking_type_id: 1, status_id: 1 };

describe('noActionText (the request page when nothing can be done)', () => {
  it('says that a closed request is closed, whoever looks', () => {
    for (const handles of [true, false]) expect(noActionText({ ...waiting, stage: 'closed' }, { handles })).toBe('הקריאה סגורה. אין פעולות זמינות.');
  });

  it('tells who handles the type that it is not their turn, and who only looks that they look', () => {
    expect(noActionText(waiting, { handles: true })).toMatch(/^אין לך פעולה זמינה בשלב הזה\. הקריאה ממתינה לאישור \/ דחייה של מש"ק או מפקד תחום רכב, /);
    expect(noActionText(waiting, { handles: false })).toMatch(/^בתפקידך את\/ה צופה בקריאה ואינך מאשר\/ת אותה\. הקריאה ממתינה ל/);
    expect(noActionText({ ...waiting, stage: 'realization', status_id: 3 }, { handles: false })).toContain('הקריאה ממתינה למימוש וסגירה, ');
    expect(noActionText({ ...waiting, booking_type_id: 11, status_id: 20 }, { handles: true })).toContain('בשלב הזה. הביטול ממתין לאישור / דחייה של מפקד תחום מזון, ');
    expect(noActionText({ ...waiting, stage: 'interviewed', booking_type_id: 14, stage_label: 'תוחקר' }, { handles: false, routeType: true })).toBe('בתפקידך את/ה צופה בקריאה. הקריאה בשלב "תוחקר"; רק בעל התפקיד שתורו במסלול יכול להעביר אותה כעת.');
  });

  it('judges by the type of the request: a רמ"ד תו"ב who approves transport only looks at the other types', () => {
    const me = { is_super_admin: false, permissions: ['transportation_control_officer_8', 'control_officer_1', 'user_1'] };
    const textFor = (type) => noActionText({ ...waiting, booking_type_id: type }, { handles: handlesType(me, type) });
    expect(textFor(8)).toContain('אין לך פעולה זמינה');
    expect(textFor(1)).toContain('צופה בקריאה');
  });
});

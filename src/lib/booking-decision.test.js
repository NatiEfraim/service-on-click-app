import { describe, expect, it } from 'vitest';
import { decisionText, namedBooking } from './booking-decision';

const NAMES = { 1: 'רכב שיתופי', 2: 'תיאום שינוע רכב לטיפול', 3: 'ציוד גברים', 4: 'ציוד נשים', 5: 'מספרה', 8: 'הובלות', 10: 'מזון מחוץ ליחידה', 11: 'מזון בתוך היחידה', 13: 'בינוי' };
const DOMAIN = { 1: 'רכב', 2: 'רכב', 3: 'ציוד', 4: 'ציוד', 8: 'הובלות', 10: 'מזון', 11: 'מזון', 13: 'בינוי' };
const waiting = (type, stage, status = 1) => ({ booking_type_id: type, booking_type_label: NAMES[type], stage, status_id: status });
const TYPES = Object.keys(DOMAIN).map(Number);

describe('decisionText (who a request waits for)', () => {
  it('names the מפקד תחום of the domain to the person who asked, on every camp type', () => {
    for (const type of TYPES) expect(decisionText(waiting(type, 'approver'), { mine: true })).toBe(`ממתין לאישור / דחייה של מפקד תחום ${DOMAIN[type]}`);
  });

  it('names both roles to whoever handles requests, because each of them may give the final answer', () => {
    for (const type of TYPES) for (const status of [1, 15, 16, 17, 18]) expect(decisionText(waiting(type, 'approver', status))).toBe(`ממתין לאישור / דחייה של מש"ק או מפקד תחום ${DOMAIN[type]}`);
  });

  it('names the רמ"ד תו"ב where the request is with them, as "yours" only to the person who asked', () => {
    for (const type of [8, 10]) {
      expect(decisionText(waiting(type, 'control_officer'), { mine: true })).toBe('ממתין לאישור / דחייה של רמ"ד תו"ב שלך');
      expect(decisionText(waiting(type, 'control_officer'))).toBe('ממתין לאישור / דחייה של רמ"ד תו"ב');
    }
  });

  it('keeps naming the station of a request that is on hold', () => {
    for (const status of [8, 9, 10, 19]) expect(decisionText(waiting(8, 'control_officer', status))).toBe('ממתין לאישור / דחייה של רמ"ד תו"ב');
  });

  it('says that the cancellation is what waits, and only for the מפקד תחום', () => {
    for (const options of [undefined, { mine: true }, { sentence: true }]) expect(decisionText(waiting(11, 'approver', 20), options)).toBe('הביטול ממתין לאישור / דחייה של מפקד תחום מזון');
  });

  it('names the barber, and the קצין ביטחון מידע on the types that they decide', () => {
    expect(decisionText(waiting(5, 'barber'))).toBe('ממתין לאישור / דחייה של הספר');
    for (const type of [15, 16]) expect(decisionText({ booking_type_id: type, stage: 'approver', status_id: 1 }, { mine: true })).toBe('ממתין לאישור / דחייה של קצין ביטחון מידע');
    for (const type of [24, 26]) expect(decisionText({ booking_type_id: type, stage: 'infosec_approval', status_id: 152 })).toBe('ממתין לאישור / דחייה של קצין ביטחון מידע');
  });

  it('is empty where nobody approves or refuses', () => {
    for (const stage of ['realization', 'closed', 'service_desk_queue', 'service_desk_handling', 'interview_assignment', 'interview_scheduled', 'interviewed', 'awaiting_clearance']) expect(decisionText(waiting(1, stage))).toBeNull();
  });

  it('takes the name of a domain without a group from its type, and does without one', () => {
    expect(decisionText({ booking_type_id: 13, booking_type_label: 'בינוי ותחזוקה', stage: 'approver', status_id: 1 }, { mine: true })).toBe('ממתין לאישור / דחייה של מפקד תחום בינוי ותחזוקה');
    expect(decisionText({ booking_type_id: 13, stage: 'approver', status_id: 1 }, { mine: true })).toBe('ממתין לאישור / דחייה של מפקד תחום');
  });
});

describe('namedBooking', () => {
  it('puts the sentence in the stage of a request, once', () => {
    const named = namedBooking({ ...waiting(13, 'approver'), stage_label: 'ממתין לאישור סופי' });
    expect(named.stage_label).toBe('ממתין לאישור / דחייה של מש"ק או מפקד תחום בינוי');
    expect(namedBooking(named)).toBe(named);
  });

  it('names a ביטחון מידע request by its handler', () => {
    const named = namedBooking({ booking_type_id: 15, status_id: 1, stage: 'approver', status_label: 'ההזמנה נשלחה', stage_label: 'ממתין לאישור סופי' });
    expect([named.status_label, named.stage_label]).toEqual(['הקריאה נשלחה', 'ממתין לאישור / דחייה של קצין ביטחון מידע']);
    expect(namedBooking(named)).toBe(named);
  });

  it('leaves every other stage as the server named it', () => {
    for (const other of [{ ...waiting(1, 'realization', 3), stage_label: 'אושרה - ממתינה למימוש וסגירה' }, { ...waiting(1, 'closed', 5), stage_label: 'סגורה' }]) expect(namedBooking(other)).toBe(other);
    expect(namedBooking(undefined)).toBeUndefined();
  });
});

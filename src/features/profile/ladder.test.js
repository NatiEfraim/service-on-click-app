import { describe, expect, it } from 'vitest';
import { laddersOf, SUPER_ADMIN_LADDERS } from './ladder';

const shown = (permissions) => laddersOf(permissions).map(({ id, steps }) => [id, steps.map(({ name, state }) => `${name}:${state}`)]);

describe('laddersOf', () => {
  it('puts a control officer on the step under the vice approver', () => {
    expect(shown(['transportation_control_officer_8', 'out_unit_food_control_officer_10', 'user_20'])).toEqual([
      ['camp', ['משתמש:done', 'רמ"ד תו"ב:here', 'מש"ק תחום:todo', 'מפקד תחום:todo', 'מפקד מחנה:todo']],
    ]);
  });

  it('leaves the control officer out where no domain has one, and marks a lower step held in other domains', () => {
    expect(shown(['admin_1', 'approver_3'])).toEqual([['camp', ['משתמש:done', 'מש"ק תחום:done', 'מפקד תחום:also', 'מפקד מחנה:here']]]);
  });

  it('gives the ICT and infosec roles their own chains', () => {
    expect(shown(['vice_approver_20', 'infosec_officer_14'])).toEqual([
      ['ict', ['משתמש:done', 'נציג מוקד:here', 'מפקד תקשוב:todo']],
      ['infosec', ['משתמש:done', 'מתאם תחקיר:done', 'קצין ביטחון מידע:here', 'מפקד ביטחון מידע:todo']],
    ]);
  });

  it('puts the super admin above the whole chain', () => {
    expect(SUPER_ADMIN_LADDERS[0].steps.map(({ name, state }) => `${name}:${state}`)).toEqual([
      'משתמש:done', 'רמ"ד תו"ב:done', 'מש"ק תחום:done', 'מפקד תחום:done', 'מפקד מחנה:done', 'מנהל מערכת:here',
    ]);
  });

  it('shows nothing to somebody who only opens requests', () => {
    expect(laddersOf(['user_1', 'department_security_officer_14'])).toEqual([]);
  });
});

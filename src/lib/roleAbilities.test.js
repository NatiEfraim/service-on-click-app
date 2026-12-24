import { describe, expect, it } from 'vitest';
import { ROLE_NAME } from './labels';
import { heldAbilities, ROLE_ABILITIES } from './roleAbilities';

// a filter label standing for the three commander roles, not a role anyone holds
const NOT_HELD = ['commander'];

describe('ROLE_ABILITIES', () => {
  it.each(Object.keys(ROLE_NAME).filter((role) => !NOT_HELD.includes(role)))('explains %s', (role) => {
    expect(ROLE_ABILITIES[role]?.text).toMatch(/\S/);
  });
});

describe('heldAbilities', () => {
  const brief = (permissions, options) => heldAbilities(permissions, options).map(({ label, text, typeIds }) => [label, text, typeIds]);

  it('gathers the types of a role, highest role first', () => {
    expect(brief(['vice_approver_2', 'vice_approver_1', 'approver_3']).map(([label, , ids]) => [label, ids])).toEqual([['מפקד תחום', [3]], ['מש"ק תחום', [1, 2]]]);
  });

  it('splits a role that does different work in different types', () => {
    expect(brief(['vice_approver_1', 'vice_approver_20'])).toEqual([
      ['מש"ק תחום', ROLE_ABILITIES.vice_approver.text, [1]],
      ['נציג מוקד', ROLE_ABILITIES['vice_approver:desk'].text, [20]],
    ]);
    expect(brief(['infosec_officer_14', 'infosec_officer_15', 'infosec_officer_24']).map(([, text]) => text)).toEqual([
      ROLE_ABILITIES['infosec_officer:clearance'].text, ROLE_ABILITIES.infosec_officer.text, ROLE_ABILITIES['infosec_officer:gate'].text,
    ]);
    expect(brief(['approver_5'])[0][1]).toBe(ROLE_ABILITIES['approver:barber'].text);
  });

  it('joins the two control officer roles', () => {
    expect(brief(['transportation_control_officer_8', 'out_unit_food_control_officer_10'])).toEqual([['רמ"ד תו"ב', ROLE_ABILITIES.transportation_control_officer.text, [8, 10]]]);
  });

  it('says a commander assigns roles only in their own unit', () => {
    expect(brief(['admin_1'])[0][1]).not.toContain('לשבץ');
    expect(brief(['admin_1'], { ownUnit: true })[0][1]).toContain('לשבץ');
  });

  it('leaves out opening requests and names it does not know', () => {
    expect(brief(['user_1', 'mystery_2', 'broken'])).toEqual([]);
  });
});

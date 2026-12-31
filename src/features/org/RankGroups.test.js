import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { cellKey } from '@/features/people/permissions';
import { RankGroups } from './RankGroups';
import { rankChoices, SCOPE } from './rankRoles';

const NAMES = { 1: 'רכב שיתופי', 2: 'טיפולי רכב', 8: 'תיאום שינוע רכב' };
const roles = ['user', 'approver', 'control_officer'];
const choices = rankChoices({
  ranks: [
    { id: 4, name: 'סגן', new: 3, existing: 10, gets_car_booking: true },
    { id: 9, name: 'אה"צ', new: 1, existing: 20, gets_car_booking: false },
    { id: 0, name: 'ללא דרגה', new: 2, existing: 0, gets_car_booking: false },
  ],
  choices: {
    roles: roles.map((role) => ({ role, needs_department: role === 'control_officer' })),
    booking_types: Object.entries(NAMES).map(([id, display_name]) => ({ id: Number(id), display_name, roles, user_by_default: id !== '1' })),
    departments: [{ id: 2, name: 'רפואה' }],
    previous: null,
  },
});
const html = (props) =>
  renderToStaticMarkup(createElement(RankGroups, { choices, scope: SCOPE.ENTERING, groups: [], errors: {}, typeName: (id) => NAMES[id], onEdit: () => {}, onRemove: () => {}, ...props })).replaceAll('&quot;', '"');
const officer = { rankIds: [4], edits: { [cellKey('control_officer', 8)]: true }, departmentId: 2 };
const nothing = { rankIds: [9], edits: { [cellKey('user', 2)]: false, [cellKey('user', 8)]: false }, departmentId: null };

describe('RankGroups', () => {
  it('says who is in a group, how many they are and what they get', () => {
    const markup = html({ groups: [officer] });
    expect(markup).toContain('סגן');
    expect(markup).toContain('3 אנשים');
    expect(markup).toContain('רמ"ד תו"ב: תיאום שינוע רכב');
    expect(markup).toContain('מחלקת רפואה');
    expect(markup).toContain('משתמש: 3 תחומים');
  });

  it('counts everybody in the unit when they are asked for', () => {
    expect(html({ groups: [officer], scope: SCOPE.EVERYBODY })).toContain('13 אנשים');
  });

  it('says it when a group gets nothing', () => {
    const markup = html({ groups: [nothing] });
    expect(markup).toContain('אדם אחד');
    expect(markup).toContain('בלי הרשאות בתחומי מפקדת המחנה');
  });

  it('ends with the ranks that are in no group, and what happens to them', () => {
    expect(html({ groups: [officer] })).toMatch(/כל השאר.*3 אנשים.*משתמש רגיל, כמו היום/);
    expect(html({ groups: [officer], scope: SCOPE.EVERYBODY })).toMatch(/כל השאר.*23 אנשים.*מי שכבר ביחידה נשאר כמו שהוא/);
    expect(html({ groups: [{ ...officer, rankIds: [4, 9, 0] }] })).not.toContain('כל השאר');
  });

  it('shows what the server refused inside the group it is about', () => {
    expect(html({ groups: [nothing, officer], errors: { 1: 'המחלקה שנבחרה אינה תקינה.' } })).toMatch(/סגן.*role="alert">המחלקה שנבחרה אינה תקינה\./);
  });
});

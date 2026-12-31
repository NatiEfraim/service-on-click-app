import { afterEach, describe, expect, it, vi } from 'vitest';
import { endViewAs, readViewAs, viewAsChoices, viewAsHeader, viewAsRoleLabel, viewAsStart } from './viewAs';

afterEach(() => vi.unstubAllGlobals());

describe('ending a view', () => {
  it('clears the borrowed scope without navigating when signing out', () => {
    const values = new Map([['soc:view-as', JSON.stringify({ role: 'approver', types: [1] })]]);
    const assign = vi.fn();
    vi.stubGlobal('window', {
      sessionStorage: { getItem: (key) => values.get(key), removeItem: (key) => values.delete(key) },
      location: { assign },
    });
    expect(readViewAs()).not.toBeNull();
    endViewAs({ reload: false });
    expect(readViewAs()).toBeNull();
    expect(assign).not.toHaveBeenCalled();
  });

  it('does not block logout when sessionStorage becomes unavailable', () => {
    vi.stubGlobal('window', { get sessionStorage() { throw new Error('SecurityError'); } });
    expect(() => endViewAs({ reload: false })).not.toThrow();
  });
});

const CAMP = [1, 2, 3, 4, 5, 8, 10, 11, 13];
const ICT = [20, 21, 22, 23, 24, 25, 26];
const NAMES = { 8: 'הובלות', 10: 'מזון מחוץ ליחידה' };
const typeName = (id) => NAMES[id] ?? `תחום ${id}`;

const option = (role, label, types) => ({ role, label, types });

const SUPER_ADMIN = [
  option('admin', 'מפקד מחנה', CAMP),
  option('approver', 'מפקד תחום', CAMP),
  option('vice_approver', 'מש"ק תחום', [...CAMP, ...ICT]),
  option('user', 'משתמש ', [...CAMP, 15, 16, ...ICT]),
  option('transportation_control_officer', 'רמ"ד תו"ב', [8]),
  option('out_unit_food_control_officer', 'רמ"ד תו"ב', [10]),
  option('barber', 'ספר', [5]),
  option('infosec_officer', 'קצין ביטחון מידע', [14, 15, 16, 24, 26]),
  option('admin_infosec', 'מפקד ביטחון מידע', [14, 15, 16]),
  option('department_security_officer', 'קב"ט מחלקתי', [14]),
  option('interview_coordinator', 'מתאם תחקיר', [14]),
  option('admin_ict', 'מפקד תקשוב', ICT),
];

const CAMP_COMMANDER = [
  option('approver', 'מפקד תחום', CAMP),
  option('vice_approver', 'מש"ק תחום', CAMP),
  option('user', 'משתמש ', CAMP),
  option('transportation_control_officer', 'רמ"ד תו"ב', [8]),
  option('out_unit_food_control_officer', 'רמ"ד תו"ב', [10]),
  option('barber', 'ספר', [5]),
];

const INFOSEC_COMMANDER = [
  option('user', 'משתמש ', [15, 16]),
  option('infosec_officer', 'קצין ביטחון מידע', [14, 15, 16]),
  option('department_security_officer', 'קב"ט מחלקתי', [14]),
  option('interview_coordinator', 'מתאם תחקיר', [14]),
];

const ICT_COMMANDER = [option('vice_approver', 'מש"ק תחום', ICT), option('user', 'משתמש ', ICT)];

const labels = (choices) => choices.map((choice) => choice.label);

describe('the roles a commander may look through', () => {
  it('offers the super admin every role beneath them, system by system, the requester last', () => {
    expect(labels(viewAsChoices(SUPER_ADMIN, undefined, typeName))).toEqual([
      'מפקד מחנה',
      'מפקד תחום',
      'מש"ק תחום',
      'רמ"ד תו"ב · הובלות',
      'רמ"ד תו"ב · מזון מחוץ ליחידה',
      'ספר',
      'קצין ביטחון מידע',
      'מפקד ביטחון מידע',
      'קב"ט מחלקתי',
      'מתאם תחקיר',
      'נציג מוקד',
      'מפקד תקשוב',
      'משתמש',
    ]);
  });

  it('splits the camp מש"ק תחום from the desk נציג מוקד, each on its own types and with a key of its own', () => {
    const choices = viewAsChoices(SUPER_ADMIN, undefined, typeName);

    expect(choices.filter((choice) => choice.role === 'vice_approver').map(({ label, types }) => [label, types])).toEqual([
      ['מש"ק תחום', CAMP],
      ['נציג מוקד', ICT],
    ]);
    expect(new Set(choices.map((choice) => choice.key)).size).toBe(choices.length);
    expect(choices.find((choice) => choice.role === 'infosec_officer').types).toEqual([14, 15, 16, 24, 26]);
    expect(choices.find((choice) => choice.role === 'user').types).toEqual([...CAMP, 15, 16, ...ICT]);
  });

  it('offers the camp commander the roles of the camp, each רמ"ד תו"ב named by its type', () => {
    expect(labels(viewAsChoices(CAMP_COMMANDER, undefined, typeName))).toEqual(['מפקד תחום', 'מש"ק תחום', 'רמ"ד תו"ב · הובלות', 'רמ"ד תו"ב · מזון מחוץ ליחידה', 'ספר', 'משתמש']);
  });

  it('names the רמ"ד תו"ב of many types by how many they are, next to the two of one type', () => {
    const officers = [option('transportation_control_officer', 'רמ"ד תו"ב', [8]), option('out_unit_food_control_officer', 'רמ"ד תו"ב', [10]), option('control_officer', 'רמ"ד תו"ב', [1, 2, 3, 4, 11, 13])];
    expect(labels(viewAsChoices(officers, undefined, typeName))).toEqual(['רמ"ד תו"ב · הובלות', 'רמ"ד תו"ב · מזון מחוץ ליחידה', 'רמ"ד תו"ב · 6 תחומים']);
    expect(labels(viewAsChoices([officers[2]], undefined, typeName))).toEqual(['רמ"ד תו"ב']);
  });

  it('offers the infosec commander the officer, the קב"ט and the coordinator, then the requester', () => {
    expect(labels(viewAsChoices(INFOSEC_COMMANDER, undefined, typeName))).toEqual(['קצין ביטחון מידע', 'קב"ט מחלקתי', 'מתאם תחקיר', 'משתמש']);
  });

  it('offers the ICT commander the desk representative on the seven ICT types, then the requester', () => {
    expect(viewAsChoices(ICT_COMMANDER, undefined, typeName)).toEqual([
      { key: 'vice_approver:20,21,22,23,24,25,26', role: 'vice_approver', label: 'נציג מוקד', types: ICT },
      { key: 'user:20,21,22,23,24,25,26', role: 'user', label: 'משתמש', types: ICT },
    ]);
  });

  it('keeps the desk name when the served route still calls the role מש"ק תחום', () => {
    const catalog = {
      routes: {
        20: {
          key: 'ict_service_desk',
          steps: [],
          requester_role: { id: 5, name: 'user', label: 'משתמש ' },
          owner_role: { id: 152, name: 'admin_ict', label: 'מפקד תקשוב' },
          roles: [{ id: 4, name: 'vice_approver', label: 'מש"ק תחום' }, { id: 152, name: 'admin_ict', label: 'מפקד תקשוב' }],
        },
      },
    };

    expect(labels(viewAsChoices([option('vice_approver', 'מש"ק תחום', [20])], catalog, typeName))).toEqual(['נציג מוקד']);
  });

  it('offers nothing when the server offers nothing', () => {
    expect(viewAsChoices([], undefined, typeName)).toEqual([]);
  });
});

describe('the view being looked through', () => {
  it('names the banner by the types being looked at', () => {
    expect(viewAsRoleLabel({ role: 'vice_approver', role_label: 'מש"ק תחום', types: [20, 21] })).toBe('נציג מוקד');
    expect(viewAsRoleLabel({ role: 'vice_approver', role_label: 'מש"ק תחום', types: [1] })).toBe('מש"ק תחום');
    expect(viewAsRoleLabel({ role: 'vice_approver', role_label: 'מש"ק תחום', types: [1, 20] })).toBe('מש"ק תחום / נציג מוקד');
    expect(viewAsRoleLabel({ role: 'user', role_label: 'משתמש ', types: [1, 20] })).toBe('משתמש');
  });

  it('reopens the dialog on the role and the types being looked at', () => {
    const choices = viewAsChoices(SUPER_ADMIN, undefined, typeName);

    expect(viewAsStart(choices, { role: 'vice_approver', types: [20, 22] })).toEqual({ key: 'vice_approver:20,21,22,23,24,25,26', types: [20, 22] });
    expect(viewAsStart(choices, { role: 'vice_approver', types: [1] })).toEqual({ key: 'vice_approver:1,2,3,4,5,8,10,11,13', types: [1] });
    expect(viewAsStart(choices, null)).toEqual({ key: 'admin:1,2,3,4,5,8,10,11,13', types: CAMP });
    expect(viewAsStart(choices, { role: 'ict_handler', types: [20] })).toEqual({ key: 'admin:1,2,3,4,5,8,10,11,13', types: CAMP });
    expect(viewAsStart([], null)).toEqual({ key: undefined, types: [] });
  });

  it('sends the role and the types in order', () => {
    expect(viewAsHeader({ role: 'vice_approver', types: [22, 20] })).toBe('role=vice_approver;types=20,22');
    expect(viewAsHeader(null)).toBeNull();
  });
});

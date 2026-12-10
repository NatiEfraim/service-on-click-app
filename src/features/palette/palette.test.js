import { describe, expect, it } from 'vitest';
import { actionItems, flatten, normalize, rankItems, recentItems, savedViewItems, scoreMatch, screenItems, typedSerial } from './palette';

const CAPS = ['audit.view', 'sync.view', 'sync.operate', 'sla.manage', 'config.global', 'users.manage', 'dashboard.view', 'reports.view', 'targets.manage'];
const makeMe = (over = {}) => {
  const { caps = [], ...rest } = over;
  return {
    user: { uuid: 'u' },
    permissions: [],
    capabilities: Object.fromEntries(CAPS.map((c) => [c, caps.includes(c)])),
    is_super_admin: false,
    is_admin: false,
    is_handler_only: false,
    managed_booking_types: [1],
    dashboard_booking_types: [1],
    ...rest,
  };
};

describe('normalize and typedSerial', () => {
  it('drops vowel marks, quotes and case', () => {
    expect(normalize(' קְרִיאָה  ')).toBe('קריאה');
    expect(normalize('דו"חות')).toBe('דוחות');
    expect(normalize('ABC')).toBe('abc');
  });
  it('reads a serial number', () => {
    expect(typedSerial(' 12 34 ')).toBe('1234');
    expect(typedSerial('12a')).toBe(null);
    expect(typedSerial('')).toBe(null);
  });
});

describe('scoreMatch', () => {
  const item = { label: 'קריאות חורגות מיעד', keywords: ['איחור'] };
  it('ranks label start over word start over anywhere over keywords', () => {
    const start = scoreMatch(item, 'קריא');
    const word = scoreMatch(item, 'חורג');
    const inside = scoreMatch(item, 'ריאות');
    const keyword = scoreMatch(item, 'איחור');
    expect(start).toBeGreaterThan(word);
    expect(word).toBeGreaterThan(inside);
    expect(inside).toBeGreaterThan(keyword);
    expect(keyword).toBeGreaterThan(0);
  });
  it('needs every word to match', () => {
    expect(scoreMatch(item, 'קריאות מיעד')).toBeGreaterThan(0);
    expect(scoreMatch(item, 'קריאות משתמשים')).toBe(0);
  });
  it('keeps server results and matches everything on empty text', () => {
    expect(scoreMatch({ label: 'x', always: true }, 'zzz')).toBe(1000);
    expect(scoreMatch(item, '  ')).toBe(1);
  });
});

describe('rankItems', () => {
  const items = [
    { id: 's1', group: 'screens', label: 'קריאות' },
    { id: 'a1', group: 'actions', label: 'כל הקריאות' },
    { id: 'a2', group: 'actions', label: 'קריאות פתוחות' },
    { id: 'r1', group: 'recent', label: 'דנה', keywords: ['55'] },
  ];
  it('groups in a fixed order and sorts by score inside a group', () => {
    const groups = rankItems(items, 'קריאות');
    expect(groups.map((g) => g.id)).toEqual(['actions', 'screens']);
    expect(groups[0].items.map((i) => i.id)).toEqual(['a2', 'a1']);
    expect(flatten(groups).map((i) => i.id)).toEqual(['a2', 'a1', 's1']);
  });
  it('limits each group', () => {
    const many = Array.from({ length: 10 }, (_, n) => ({ id: String(n), group: 'screens', label: `מסך ${n}` }));
    expect(rankItems(many, 'מסך', 3)[0].items).toHaveLength(3);
  });
  it('finds a recent request by its number', () => {
    expect(flatten(rankItems(items, '55')).map((i) => i.id)).toEqual(['r1']);
  });
});

describe('what the palette reaches', () => {
  it('lists only screens the user can open', () => {
    const plain = screenItems(makeMe()).map((i) => i.href);
    expect(plain).not.toContain('/reports');
    expect(plain).not.toContain('/audit');
    const more = screenItems(makeMe({ caps: ['reports.view', 'audit.view', 'users.manage'], is_super_admin: true })).map((i) => i.href);
    expect(more).toEqual(expect.arrayContaining(['/reports', '/audit', '/manage/users']));
  });
  it('offers "waiting for me" only to someone who acts on requests', () => {
    expect(actionItems(makeMe()).some((i) => i.id === 'action:mine')).toBe(false);
    expect(actionItems(makeMe({ permissions: ['approver_1'] })).some((i) => i.id === 'action:mine')).toBe(true);
    expect(actionItems(makeMe()).every((i) => i.href.startsWith('/requests?view='))).toBe(true);
  });
  it('maps saved views and recent requests', () => {
    expect(savedViewItems([{ key: 'k', name: 'שלי', query: 'view=all' }])[0]).toMatchObject({ group: 'views', href: '/requests?view=all' });
    expect(savedViewItems([{ key: 'k', name: 'ריק', query: '' }])[0].href).toBe('/requests');
    expect(recentItems([{ key: 'u', serial: '9', title: '', type: 'רכב' }])[0]).toMatchObject({ group: 'recent', label: 'קריאה 9', bookingKey: 'u' });
  });
});

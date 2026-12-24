import { describe, expect, it } from 'vitest';
import { addView, cleanViewName, listKey, parseList, pushRecent, recentFromBooking, removeByKey, renameView, viewNameError, viewQuery, withoutTutorial } from './localList';
import { TUTORIAL_ID_MARK } from './tutorialMode';

describe('listKey', () => {
  it('is per user and empty without one', () => {
    expect(listKey('recent', 'u1')).toBe('soc:recent:v1:u1');
    expect(listKey('recent', 'u1')).not.toBe(listKey('recent', 'u2'));
    expect(listKey('recent', null)).toBe(null);
  });
});

describe('parseList', () => {
  it('reads arrays of objects and drops anything else', () => {
    expect(parseList('[{"key":"a"},1,null,[]]')).toEqual([{ key: 'a' }]);
    expect(parseList('{"a":1}')).toEqual([]);
    expect(parseList('not json')).toEqual([]);
    expect(parseList(null)).toEqual([]);
  });
});

describe('withoutTutorial', () => {
  it('drops the dummy bookings of a tutorial, and gives back the same list when there are none', () => {
    const real = [{ key: 'a' }, { name: 'no key' }];
    expect(withoutTutorial([{ key: `${TUTORIAL_ID_MARK}000000000001` }, ...real])).toEqual(real);
    expect(withoutTutorial(real)).toBe(real);
  });
});

describe('recent list', () => {
  it('puts the newest first, without duplicates, at most five', () => {
    let list = [];
    for (const key of ['1', '2', '3', '4', '5', '6']) list = pushRecent(list, { key });
    expect(list.map((item) => item.key)).toEqual(['6', '5', '4', '3', '2']);
    list = pushRecent(list, { key: '4' });
    expect(list.map((item) => item.key)).toEqual(['4', '6', '5', '3', '2']);
  });
  it('ignores items without a key and removes by key', () => {
    const list = [{ key: 'a' }];
    expect(pushRecent(list, {})).toBe(list);
    expect(removeByKey(list, 'a')).toEqual([]);
    expect(removeByKey(list, 'b')).toBe(list);
  });
  it('builds an entry from a booking', () => {
    expect(recentFromBooking({ uuid: 'x', serial_number: 12, owner_name: 'דנה', booking_type_label: 'רכב', booking_type_id: 2 }, 5)).toEqual({ key: 'x', serial: '12', title: 'דנה', type: 'רכב', typeId: 2, at: 5 });
    expect(recentFromBooking({ serial_number: 7 }, 1).key).toBe('7');
    expect(recentFromBooking({})).toBe(null);
  });
});

describe('saved views', () => {
  it('cleans and checks names', () => {
    expect(cleanViewName('  a   b ')).toBe('a b');
    const list = [{ key: 'k', name: 'שלי' }];
    expect(viewNameError(list, '  ')).toMatch(/שם/);
    expect(viewNameError(list, ' שלי ')).toMatch(/כבר/);
    expect(viewNameError(list, 'שלי', 'k')).toBe(null);
    expect(viewNameError(list, 'אחרת')).toBe(null);
  });
  it('adds newest first, renames and removes', () => {
    let list = addView([], 'א', 'view=all', () => 'k1');
    list = addView(list, 'ב', 'view=open', () => 'k2');
    expect(list.map((view) => view.key)).toEqual(['k2', 'k1']);
    list = renameView(list, 'k1', ' ג ');
    expect(list[1]).toEqual({ key: 'k1', name: 'ג', query: 'view=all' });
    expect(removeByKey(list, 'k2').map((view) => view.key)).toEqual(['k1']);
  });
  it('keys a filter combination without the drawer or page, in a stable order', () => {
    expect(viewQuery('view=all&booking=abc&types=1&page=3')).toBe('types=1&view=all');
    expect(viewQuery('types=1&view=all')).toBe(viewQuery('view=all&types=1'));
    expect(viewQuery('q=&view=open')).toBe('view=open');
  });
});

import { describe, expect, it } from 'vitest';
import { matchesSearch, MAX_SEARCH_DIGITS, parseSearch } from './search';

describe('parseSearch', () => {
  it('asks for everybody when the box is empty', () => {
    expect(parseSearch('')).toEqual({ kind: 'all', identifier: '', query: '', words: [] });
    expect(parseSearch('   ')).toEqual({ kind: 'all', identifier: '', query: '', words: [] });
  });

  it('reads digits as a number, and asks the server for the words with one space between them', () => {
    expect(parseSearch('99810')).toEqual({ kind: 'number', identifier: '99810', query: '99810', words: ['99810'] });
    expect(parseSearch(' 998   107 ')).toEqual({ kind: 'number', identifier: '998107', query: '998 107', words: ['998', '107'] });
  });

  it('does not send a digit string the server would answer with 422', () => {
    const tooLong = '1'.repeat(MAX_SEARCH_DIGITS + 1);
    const parsed = parseSearch(tooLong);
    expect(parsed.kind).toBe('invalid');
    expect(parsed.message).toContain('9');
    expect(parseSearch('1'.repeat(MAX_SEARCH_DIGITS)).kind).toBe('number');
  });

  it('reads anything else as a name, keeping its words', () => {
    expect(parseSearch('נתנאל  רפאל')).toEqual({ kind: 'name', identifier: 'נתנאלרפאל', query: 'נתנאל רפאל', words: ['נתנאל', 'רפאל'] });
    expect(parseSearch('דניאל')).toEqual({ kind: 'name', identifier: 'דניאל', query: 'דניאל', words: ['דניאל'] });
  });

  it('keeps characters that would break the address out of the request', () => {
    expect(parseSearch('a/b?c#d%e').identifier).toBe('abcde');
    expect(parseSearch('a/b c%d').query).toBe('ab cd');
    expect(parseSearch('/%?')).toEqual({ kind: 'all', identifier: '', query: '', words: [] });
  });
});

const PEOPLE = [
  { name: 'דניאל יצחק קם', personalNumber: '99815386', personalId: '315552810' },
  { name: 'אופיר גולדברג', personalNumber: '99807387', personalId: null },
  { name: null, personalNumber: null, personalId: '123456789' },
  { name: 'נתן חיים מססה', personalNumber: '99810738', personalId: '213103088' },
];

describe('matchesSearch', () => {
  const find = (text) => PEOPLE.filter((person) => matchesSearch(person, parseSearch(text))).map((person) => person.name ?? person.personalId);

  it('matches everybody for an empty search and nobody for an invalid one', () => {
    expect(find('')).toHaveLength(4);
    expect(find('1'.repeat(12))).toEqual([]);
  });

  it('matches any part of a personal number or of an ID number', () => {
    expect(find('107')).toEqual(['נתן חיים מססה']);
    expect(find('10738')).toEqual(['נתן חיים מססה']);
    // 99807387 has 0738 inside it too.
    expect(find('0738')).toEqual(['אופיר גולדברג', 'נתן חיים מססה']);
    expect(find('5386')).toEqual(['דניאל יצחק קם']);
    expect(find('3155')).toEqual(['דניאל יצחק קם']);
    expect(find('4567')).toEqual(['123456789']);
    expect(find('998')).toEqual(['דניאל יצחק קם', 'אופיר גולדברג', 'נתן חיים מססה']);
    expect(find('5555555')).toEqual([]);
  });

  it('matches any part of the name: every word somewhere in it, in any order', () => {
    expect(find('חיים מססה')).toEqual(['נתן חיים מססה']);
    expect(find('מססה נתן')).toEqual(['נתן חיים מססה']);
    expect(find('יצחק')).toEqual(['דניאל יצחק קם']);
    expect(find('ברג')).toEqual(['אופיר גולדברג']);
    expect(find('דני יצ')).toEqual(['דניאל יצחק קם']);
    expect(find('חיים גולד')).toEqual([]);
  });

  it('matches the name without its spaces too', () => {
    expect(find('נתןחיים')).toEqual(['נתן חיים מססה']);
    expect(find('חייםמססה')).toEqual(['נתן חיים מססה']);
  });

  it('takes a name and a number together', () => {
    expect(find('חיים 0738')).toEqual(['נתן חיים מססה']);
    expect(find('חיים 5386')).toEqual([]);
  });
});

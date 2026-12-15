import { describe, expect, it } from 'vitest';
import { matchTypes, normalize, splitHighlight } from './typeMatch';

const topics = [
  {
    id: 1, name: 'מפקדת מחנה',
    groups: [
      { id: 1, name: 'הסעות', types: [{ id: 1, name: 'הסעה' }, { id: 2, name: 'בקשת רכב', description: 'נסיעה לבסיס' }] },
      { id: 2, name: 'מזון', types: [{ id: 3, name: 'כיבוד לאירוע' }, { id: 4, name: 'ארוחת צהריים', keywords: ['אוכל'] }] },
    ],
  },
  { id: 2, name: 'תקשוב', groups: [{ id: 3, name: 'מחשוב', types: [{ id: 5, name: 'הרשאת מחשב' }, { id: 6, name: 'קו טלפון' }] }] },
];

describe('normalize', () => {
  it('drops niqqud, quotes, spaces and folds final letters', () => {
    expect(normalize('שָׁלוֹם')).toBe('שלומ');
    expect(normalize('צה"ל')).toBe('צהל');
    expect(normalize('מ׳ פ׳')).toBe('מפ');
    expect(normalize('Abc Def')).toBe('abcdef');
  });
});

describe('matchTypes', () => {
  it('returns nothing for an empty query', () => {
    expect(matchTypes(topics, '  ')).toEqual([]);
  });
  it('ranks exact, then prefix, then word, then inside', () => {
    expect(matchTypes(topics, 'הסעה').map((hit) => hit.type.id)).toEqual([1]);
    const ids = matchTypes(topics, 'רכ').map((hit) => hit.type.id);
    expect(ids[0]).toBe(2);
  });
  it('folds final letters in the query', () => {
    expect(matchTypes(topics, 'מחשב').map((hit) => hit.type.id)).toContain(5);
    expect(matchTypes(topics, 'הרשאתמחשב').map((hit) => hit.type.id)).toEqual([5]);
  });
  it('matches description, keywords and category below names', () => {
    expect(matchTypes(topics, 'נסיעה').map((hit) => hit.type.id)).toEqual([2]);
    expect(matchTypes(topics, 'אוכל').map((hit) => hit.type.id)).toEqual([4]);
    const byCategory = matchTypes(topics, 'תקשוב');
    expect(byCategory.map((hit) => hit.type.id)).toEqual([5, 6]);
    expect(byCategory[0].range).toBeNull();
  });
  it('puts name hits before category hits', () => {
    const hits = matchTypes(topics, 'מזונ');
    expect(hits.every((hit) => hit.score === 5)).toBe(true);
  });
  it('gives a highlight range in the original name', () => {
    const [hit] = matchTypes(topics, 'טלפון');
    expect(splitHighlight(hit.type.name, hit.range)).toEqual(['קו ', 'טלפון', '']);
  });
  it('maps the range across removed characters', () => {
    const local = [{ id: 1, name: 'x', groups: [{ id: 1, name: 'y', types: [{ id: 9, name: 'צה"ל שלום' }] }] }];
    const [hit] = matchTypes(local, 'צהל');
    expect(splitHighlight(hit.type.name, hit.range)).toEqual(['', 'צה"ל', ' שלום']);
  });
});

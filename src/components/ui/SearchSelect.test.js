import { describe, expect, it } from 'vitest';
import { searchKey } from './SearchSelect';

describe('searchKey', () => {
  it('finds a unit however its quotes are spelled', () => {
    expect(searchKey('חט"ל 99')).toContain(searchKey('חטל'));
    expect(searchKey('חט״ל 99')).toBe(searchKey("חט''ל  99"));
  });

  it('ignores case and extra spaces', () => {
    expect(searchKey('  North   Wing ')).toBe('north wing');
  });
});

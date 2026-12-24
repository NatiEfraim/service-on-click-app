import { describe, expect, it } from 'vitest';
import { pickedText, searchKey, toggleValue } from './SearchSelect';

describe('searchKey', () => {
  it('finds a unit however its quotes are spelled', () => {
    expect(searchKey('חט"ל 99')).toContain(searchKey('חטל'));
    expect(searchKey('חט״ל 99')).toBe(searchKey("חט''ל  99"));
  });

  it('ignores case and extra spaces', () => {
    expect(searchKey('  North   Wing ')).toBe('north wing');
  });
});

describe('multiple', () => {
  const keys = ['1', '2', '3'];
  it('ticks and clears one option, in the order of the list', () => {
    expect(toggleValue('', '2', keys)).toBe('2');
    expect(toggleValue('2', '1', keys)).toBe('1,2');
    expect(toggleValue('1,2', '2', keys)).toBe('1');
    expect(toggleValue('1', '1', keys)).toBe('');
  });

  it('the "all" row clears everything', () => {
    expect(toggleValue('1,3', '', keys)).toBe('');
  });

  it('says what is picked', () => {
    expect(pickedText([], 'הכול')).toBe('הכול');
    expect(pickedText(['א'], 'הכול')).toBe('א');
    expect(pickedText(['א', 'ב', 'ג'], 'הכול')).toBe('א +2');
  });
});

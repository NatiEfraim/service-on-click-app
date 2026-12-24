import { describe, expect, it } from 'vitest';
import { unitDisplayName } from './unitName';

describe('unitDisplayName', () => {
  it('is the Vatican name, number included, as it is stored', () => {
    expect(unitDisplayName({ name: 'חט"ל', vatican_name: 'חט"ל 99' })).toBe('חט"ל 99');
  });
  it.each([['null', null], ['empty', ''], ['spaces', '  '], ['not sent', undefined]])('is the site name when the Vatican name is %s', (_name, vatican_name) => {
    expect(unitDisplayName({ name: 'חט"ל', vatican_name })).toBe('חט"ל');
  });
  it('is nothing for no unit', () => expect([unitDisplayName(null), unitDisplayName(undefined)]).toEqual([undefined, undefined]));
});

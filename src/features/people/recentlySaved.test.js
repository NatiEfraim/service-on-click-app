import { describe, expect, it } from 'vitest';
import { clearSaved, isFreshlySaved, markSaved } from './recentlySaved';

describe('recentlySaved', () => {
  it('marks, expires and clears', () => {
    markSaved('u1', 1000);
    expect(isFreshlySaved('u1', 2000)).toBe(true);
    expect(isFreshlySaved('u1', 1000 + 10001)).toBe(false);
    markSaved('u2', 0);
    clearSaved('u2');
    expect(isFreshlySaved('u2', 1)).toBe(false);
    expect(isFreshlySaved('nobody')).toBe(false);
  });
});

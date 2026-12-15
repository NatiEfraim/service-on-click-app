import { describe, expect, it } from 'vitest';
import { flipOffset } from './flip-rows';

const view = { top: 0, bottom: 500 };

describe('flipOffset', () => {
  it('starts a visible row from its old place', () => {
    expect(flipOffset(100, 300, 40, view)).toBe(-200);
    expect(flipOffset(300, 100, 40, view)).toBe(200);
  });
  it('does not move a row that stayed put', () => {
    expect(flipOffset(100, 100, 40, view)).toBe(0);
    expect(flipOffset(100, 100.2, 40, view)).toBe(0);
  });
  it('snaps rows that are out of sight before and after', () => {
    expect(flipOffset(2000, 3000, 40, view)).toBe(0);
    expect(flipOffset(-900, -300, 40, view, 80)).toBe(0);
  });
  it('caps a long trip to one view height, so far rows slide in from just past the edge', () => {
    expect(flipOffset(5000, 100, 40, view)).toBe(500);
    expect(flipOffset(100, 5000, 40, view)).toBe(-500);
  });
  it('counts a row near the edge (inside the margin) as visible', () => {
    expect(flipOffset(530, 700, 40, view, 80)).toBe(-170);
  });
});

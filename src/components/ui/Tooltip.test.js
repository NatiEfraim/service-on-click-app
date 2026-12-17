import { describe, expect, it } from 'vitest';
import { placeTip } from './Tooltip';

const anchor = { top: 100, bottom: 124, left: 400, width: 80 };
const tip = { width: 100, height: 30 };

describe('placeTip', () => {
  it('centres above the anchor box, clear of it', () => {
    const s = placeTip(anchor, tip, 1000);
    expect(s.above).toBe(true);
    expect(s.top + tip.height).toBeLessThanOrEqual(anchor.top);
    expect(s.left).toBe(390);
    expect(s.arrow).toBe(50);
  });
  it('flips below only when there is no room above', () => {
    const s = placeTip({ ...anchor, top: 20, bottom: 44 }, tip, 1000);
    expect(s.above).toBe(false);
    expect(s.top).toBeGreaterThanOrEqual(44);
  });
  it('clamps to the window and keeps the arrow on the anchor', () => {
    const s = placeTip({ ...anchor, left: 0, width: 20 }, tip, 1000);
    expect(s.left).toBe(8);
    expect(s.arrow).toBe(10);
  });
  it('does not depend on a pointer position', () => {
    expect(placeTip(anchor, tip, 1000)).toEqual(placeTip(anchor, tip, 1000));
  });
});

describe('placeTip vertical fit', () => {
  const a = { top: 20, bottom: 44, left: 400, width: 80 };
  it('goes below when it fits there', () => {
    expect(placeTip(a, tip, 1000, 600).above).toBe(false);
  });
  it('picks the side with more room when neither fits', () => {
    const big = { width: 100, height: 300 };
    expect(placeTip({ ...a, top: 270, bottom: 294 }, big, 1000, 400).above).toBe(true);
    expect(placeTip({ ...a, top: 20, bottom: 44 }, big, 1000, 400).above).toBe(false);
  });
});

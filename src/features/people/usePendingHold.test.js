import { describe, expect, it } from 'vitest';
import { holdLeft, SPIN_MIN_MS } from './usePendingHold';

describe('holdLeft', () => {
  it('keeps a just-shown spinner up for the minimum, then lets it go', () => {
    expect(holdLeft(1000, 1000)).toBe(SPIN_MIN_MS);
    expect(holdLeft(1000, 1300)).toBe(SPIN_MIN_MS - 300);
    expect(holdLeft(1000, 1000 + SPIN_MIN_MS + 50)).toBe(0);
  });
});

describe('liveWindowMs', async () => {
  const { liveWindowMs, SPIN_FADE_MS, REVEAL_MS, REVEAL_SPREAD_MS } = await import('./usePendingHold');
  it('outlasts hold + fade-out + the longer of glide and reveal', () => {
    expect(liveWindowMs(260)).toBeGreaterThan(SPIN_MIN_MS + SPIN_FADE_MS + Math.max(260, REVEAL_MS + REVEAL_SPREAD_MS));
    expect(liveWindowMs(260)).toBeGreaterThan(900);
  });
});

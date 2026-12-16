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

describe('pending roles', () => {
  it('mark → resolve, notifying subscribers', async () => {
    const { markSaved, isPending, resolvePending, subscribe } = await import('./recentlySaved');
    let heard = 0;
    const off = subscribe(() => heard++);
    markSaved('p1');
    expect(isPending('p1')).toBe(true);
    resolvePending('p1');
    expect(isPending('p1')).toBe(false);
    expect(heard).toBe(2);
    off();
    resolvePending('p1');
    expect(heard).toBe(2);
  });

  it('times out after 10s; a re-mark restarts the clock', async () => {
    const { vi } = await import('vitest');
    vi.useFakeTimers();
    const { markSaved, isPending } = await import('./recentlySaved');
    markSaved('p2');
    vi.advanceTimersByTime(6000);
    markSaved('p2');
    vi.advanceTimersByTime(6000);
    expect(isPending('p2')).toBe(true);
    vi.advanceTimersByTime(4001);
    expect(isPending('p2')).toBe(false);
    vi.useRealTimers();
  });

  it('settling without any chip change still ends pending, and keeps the fresh mark', async () => {
    const { vi } = await import('vitest');
    vi.useFakeTimers();
    const { markSaved, isPending, isFreshlySaved, settlePending } = await import('./recentlySaved');
    markSaved('p3');
    settlePending('p3');
    expect(isPending('p3')).toBe(true);
    vi.advanceTimersByTime(0);
    expect(isPending('p3')).toBe(false);
    expect(isFreshlySaved('p3')).toBe(true);
    vi.useRealTimers();
  });
});

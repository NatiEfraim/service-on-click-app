import { describe, expect, it, vi } from 'vitest';
import { getData } from '@/lib/api/client';
import { pollVaticanRuns, runIsBusy, runProgress } from './useVaticanRuns';
vi.mock('@/lib/api/client', () => ({ getData: vi.fn() }));

describe('Vatican server runs', () => {
  it('keeps every nonterminal phase busy and unknown progress unknown', () => {
    for (const status of ['queued', 'fetching', 'processing', 'finalizing']) {
      expect(runIsBusy({ status })).toBe(true);
      expect(runProgress({ status, progress: null })).toBeNull();
    }
    expect(runIsBusy({ status: 'failed' })).toBe(false);
    expect(runProgress({ status: 'completed', progress: 100 })).toBe(100);
  });
  it('reconnects active work and fetches completion after it disappears from active', async () => {
    const known = new Map();
    const run = { id: 42, kind: 'users', status: 'processing', progress: 25 };
    getData.mockResolvedValueOnce([run]).mockResolvedValueOnce(run);
    expect(await pollVaticanRuns(known)).toEqual([run]);
    const done = { ...run, status: 'completed', progress: 100 };
    getData.mockResolvedValueOnce([]).mockResolvedValueOnce(done);
    expect(await pollVaticanRuns(known)).toEqual([done]);
    getData.mockResolvedValueOnce([]);
    expect(await pollVaticanRuns(known)).toEqual([done]);
    expect(getData).toHaveBeenCalledTimes(5);
  });
});

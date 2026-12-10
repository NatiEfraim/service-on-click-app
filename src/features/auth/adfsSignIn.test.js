import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { createLoginGate, LOOP_WINDOW_MS, MIN_GAP_MS, signInWithAdfs } from './adfsSignIn';

const START = 1_700_000_000_000;

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

const throttled = (seconds) => new ApiError(429, 'בקשות מרובות לשרת. נא לנסות שוב מאוחר יותר', {}, seconds);

/**
 * One page load. `sessions` answers GET /user in turn (the last answer repeats); `logins` lists what each POST /login
 * throws (undefined = it succeeds). Pages built on the same `storage` are tabs / refreshes of one browser.
 */
function page({ sessions = ['out'], logins = [], storage = memoryStorage(), clock = { now: START } } = {}) {
  const answers = [...sessions];
  const failures = [...logins];
  const seen = { sessions: 0, tokens: 0, logins: [], slept: [], steps: [], locked: 0 };
  const deps = {
    gate: createLoginGate(storage),
    session: async () => {
      seen.sessions += 1;
      return answers.length > 1 ? answers.shift() : answers[0];
    },
    adfsToken: async () => {
      seen.tokens += 1;
      return `adfs-token-${seen.tokens}`;
    },
    login: async (token) => {
      seen.logins.push({ token, at: clock.now });
      const failure = failures.shift();
      if (failure) throw failure;
    },
    lock: async (task) => {
      seen.locked += 1;
      return task();
    },
    sleep: async (ms) => {
      seen.slept.push(ms);
      clock.now += ms;
    },
    now: () => clock.now,
    onStep: (step) => seen.steps.push(step),
  };
  return { deps, seen, storage, clock };
}

describe('signInWithAdfs', () => {
  it('does not log in again while the session is still alive (F5 on the login page)', async () => {
    const { deps, seen } = page({ sessions: ['in'] });

    expect(await signInWithAdfs(deps)).toBe('signed-in');
    expect(seen.tokens).toBe(0);
    expect(seen.logins).toEqual([]);
  });

  it('logs in once with the ADFS token when the session is gone', async () => {
    const { deps, seen } = page({ sessions: ['out'] });

    expect(await signInWithAdfs(deps)).toBe('signed-in');
    expect(seen.logins).toEqual([{ token: 'adfs-token-1', at: START }]);
    expect(seen.locked).toBe(1);
    expect(seen.steps.map((s) => s.step)).toEqual(['checking', 'waiting', 'signing-in']);
  });

  it('keeps logins from one browser at least MIN_GAP_MS apart: F5 right after a login waits its turn', async () => {
    const storage = memoryStorage();
    // The page before the F5 sent its login two seconds ago; the reload cut off the answer (and its cookie).
    createLoginGate(storage).started(START);
    const { deps, seen } = page({ storage, clock: { now: START + 2_000 } });

    expect(await signInWithAdfs(deps)).toBe('signed-in');
    expect(seen.slept).toEqual([MIN_GAP_MS - 2_000]);
    expect(seen.logins).toEqual([{ token: 'adfs-token-1', at: START + MIN_GAP_MS }]);
  });

  it('a burst of refreshes sends one login every MIN_GAP_MS, not one per page load', async () => {
    const storage = memoryStorage();
    const clock = { now: START };
    const sent = [];
    // Five page loads half a second apart. Every one but the last dies (F5) mid-login or while it waits.
    for (let i = 0; i < 5; i += 1) {
      const last = i === 4;
      const controller = new AbortController();
      const one = page({ storage, clock });
      one.deps.login = async () => {
        sent.push(clock.now);
        if (!last) {
          controller.abort();
          throw new DOMException('The page was reloaded', 'AbortError');
        }
      };
      if (!last) {
        one.deps.sleep = async (_ms, signal) => {
          controller.abort();
          signal.throwIfAborted();
        };
      }
      await signInWithAdfs({ ...one.deps, signal: controller.signal }).catch(() => {});
      clock.now += 500;
    }

    expect(sent).toEqual([START, START + MIN_GAP_MS]);
  });

  it('finds the session another tab made while it waited, and does not log in itself', async () => {
    const storage = memoryStorage();
    const clock = { now: START };
    createLoginGate(storage).started(START - 1_000); // another tab's login left a second ago
    const { deps, seen } = page({ storage, clock, sessions: ['out', 'in'] });

    expect(await signInWithAdfs(deps)).toBe('signed-in');
    expect(seen.slept).toEqual([MIN_GAP_MS - 1_000]);
    expect(seen.logins).toEqual([]);
  });

  it('on its turn, re-checks the session first: the tab before it may have just signed in', async () => {
    const { deps, seen } = page({ sessions: ['out', 'in'] });

    expect(await signInWithAdfs(deps)).toBe('signed-in');
    expect(seen.tokens).toBe(1);
    expect(seen.logins).toEqual([]);
  });

  it('after a 429, waits the Retry-After and then logs in again on its own with a fresh token', async () => {
    const { deps, seen } = page({ logins: [throttled(30)] });

    expect(await signInWithAdfs(deps)).toBe('signed-in');
    expect(seen.logins.map((l) => l.token)).toEqual(['adfs-token-1', 'adfs-token-2']);
    expect(seen.logins[1].at - seen.logins[0].at).toBe(30_000);
    expect(seen.steps).toContainEqual({ step: 'throttled', until: START + 30_000 });
  });

  it('a refresh during the 429 wait does not send a login: it shows the same countdown', async () => {
    const storage = memoryStorage();
    const clock = { now: START };
    createLoginGate(storage).throttled(START, 40);
    clock.now += 15_000;
    const { deps, seen } = page({ storage, clock });

    expect(await signInWithAdfs(deps)).toBe('signed-in');
    expect(seen.steps[1]).toEqual({ step: 'throttled', until: START + 40_000 });
    expect(seen.logins).toEqual([{ token: 'adfs-token-1', at: START + 40_000 }]);
  });

  it('waits a minute when the 429 has no Retry-After', async () => {
    const { deps, seen } = page({ logins: [throttled(null)] });

    await signInWithAdfs(deps);
    expect(seen.logins[1].at - seen.logins[0].at).toBe(60_000);
  });

  it('a throttled session check (429 on GET /user) means signed in: it waits, then goes on without a login', async () => {
    const { deps, seen } = page({ sessions: [{ retryAfter: 12 }, 'in'] });

    expect(await signInWithAdfs(deps)).toBe('signed-in');
    expect(seen.slept).toEqual([12_000]);
    expect(seen.logins).toEqual([]);
  });

  it('does not repeat a login that succeeded moments ago and is already gone (a loop); it asks instead', async () => {
    const storage = memoryStorage();
    const clock = { now: START };
    createLoginGate(storage).signedIn(START - 10_000);
    const { deps, seen } = page({ storage, clock });

    expect(await signInWithAdfs(deps)).toBe('paused');
    expect(seen.logins).toEqual([]);

    // The person presses the button.
    expect(await signInWithAdfs({ ...deps, force: true })).toBe('signed-in');
    expect(seen.logins).toHaveLength(1);
  });

  it('logs in on its own again once the last login is older than the loop window', async () => {
    const storage = memoryStorage();
    createLoginGate(storage).signedIn(START - LOOP_WINDOW_MS);
    const { deps, seen } = page({ storage });

    expect(await signInWithAdfs(deps)).toBe('signed-in');
    expect(seen.logins).toHaveLength(1);
  });

  it('throws what a failed login threw (not a 429), and the next attempt still keeps the gap', async () => {
    const refused = new ApiError(403, 'המשתמש לא קיים במערכת');
    const { deps, seen } = page({ logins: [refused] });

    await expect(signInWithAdfs(deps)).rejects.toBe(refused);
    expect(deps.gate.waitMs(START)).toBe(MIN_GAP_MS);
    expect(seen.logins).toHaveLength(1);
  });

  it('stops without a login when the page goes away', async () => {
    const controller = new AbortController();
    const { deps, seen } = page();
    deps.session = async () => {
      controller.abort();
      return 'out';
    };

    await expect(signInWithAdfs({ ...deps, signal: controller.signal })).rejects.toThrow();
    expect(seen.tokens).toBe(0);
    expect(seen.logins).toEqual([]);
  });
});

describe('createLoginGate', () => {
  it('is shared by every page of the browser through the storage', () => {
    const storage = memoryStorage();
    createLoginGate(storage).started(START);
    expect(createLoginGate(storage).waitMs(START + 1_000)).toBe(MIN_GAP_MS - 1_000);
    expect(createLoginGate(storage).waitMs(START + MIN_GAP_MS)).toBe(0);
  });

  it('never waits longer than the gap for a login time in the future (the clock moved back)', () => {
    const storage = memoryStorage();
    createLoginGate(storage).started(START + 3_600_000);
    expect(createLoginGate(storage).waitMs(START)).toBe(MIN_GAP_MS);
  });

  it('forgets the 429 wait after a successful login', () => {
    const gate = createLoginGate(memoryStorage());
    gate.throttled(START, 50);
    expect(gate.blockedUntil(START)).toBe(START + 50_000);
    gate.signedIn(START + 1);
    expect(gate.blockedUntil(START + 1)).toBe(null);
  });

  it('treats unreadable storage as empty, and works from memory when storage is missing or full', () => {
    expect(createLoginGate(memoryStorage({ 'soc:login-gate': '{not json' })).waitMs(START)).toBe(0);
    expect(createLoginGate(memoryStorage({ 'soc:login-gate': '"text"' })).waitMs(START)).toBe(0);

    const noStorage = createLoginGate(null);
    noStorage.started(START);
    expect(noStorage.waitMs(START)).toBe(MIN_GAP_MS);

    const full = memoryStorage();
    full.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    const gate = createLoginGate(full);
    gate.throttled(START, 20);
    expect(gate.blockedUntil(START)).toBe(START + 20_000);
  });
});

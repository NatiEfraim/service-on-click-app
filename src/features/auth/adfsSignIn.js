import { ApiError, retryAfterMs } from '@/lib/api/client';

/*
 * Signing in through ADFS without flooding POST /login.
 *
 * The API counts every POST /login in its rate limit (100 a minute). A login from a browser with no live session is
 * counted against the address it comes from, and behind the Next.js proxy that is one address for everybody. The login
 * page used to send a login on every page load, so a burst of F5 presses ended in 429 for up to a minute. Now:
 *  - a page first asks whether its session is still alive (GET /user; the API does not count a 401 there) and logs in
 *    only when it is not;
 *  - one browser sends at most one login every MIN_GAP_MS, however many refreshes or tabs there are, and tabs take
 *    turns (one logs in, the others find the session it made);
 *  - after a 429 no page of this browser sends a login before the server's Retry-After; then one is sent again on its
 *    own, with a fresh ADFS token;
 *  - a login that succeeded moments ago and is already gone is not repeated on its own (that is a loop); the person
 *    is asked instead.
 */

const STORE_KEY = 'soc:login-gate';
export const MIN_GAP_MS = 5_000;
export const LOOP_WINDOW_MS = 30_000;
// A stored time further ahead than this is not trusted (the clock changed, or the record is garbage).
const MAX_WAIT_MS = 10 * 60_000;

function browserStorage() {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

const time = (value) => (Number.isFinite(value) ? value : null);

/** What this browser remembers about its last logins, shared by every tab and kept across refreshes (localStorage). */
export function createLoginGate(storage = browserStorage()) {
  let memory = {};
  let broken = !storage;

  const read = () => {
    if (broken) return memory;
    try {
      const saved = JSON.parse(storage.getItem(STORE_KEY) ?? '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch {
      return {};
    }
  };

  const write = (patch) => {
    memory = { ...read(), ...patch };
    if (broken) return;
    try {
      storage.setItem(STORE_KEY, JSON.stringify(memory));
    } catch {
      // Full or blocked storage: this page still remembers, the next one starts afresh.
      broken = true;
    }
  };

  return {
    /** How long before this browser may send another login (0 = now). */
    waitMs(now) {
      const { startedAt, blockedUntil } = read();
      const gap = time(startedAt) === null ? 0 : Math.min(MIN_GAP_MS, startedAt + MIN_GAP_MS - now);
      const blocked = time(blockedUntil) === null ? 0 : Math.min(MAX_WAIT_MS, blockedUntil - now);
      return Math.max(0, gap, blocked);
    },
    /** When the wait the server asked for (429) ends, or null when there is none. */
    blockedUntil(now) {
      const until = time(read().blockedUntil);
      return until !== null && until > now ? Math.min(until, now + MAX_WAIT_MS) : null;
    },
    /** A login succeeded less than LOOP_WINDOW_MS ago. */
    justSignedIn(now) {
      const at = time(read().signedInAt);
      return at !== null && now >= at && now - at < LOOP_WINDOW_MS;
    },
    started(now) {
      write({ startedAt: now });
    },
    throttled(now, retryAfterSeconds) {
      write({ blockedUntil: now + retryAfterMs(retryAfterSeconds) });
    },
    signedIn(now) {
      write({ blockedUntil: null, signedInAt: now });
    },
  };
}

/**
 * Runs until this browser holds a live session ('signed-in') or a login would repeat one that just vanished
 * ('paused'). Throws what a failed login threw (except 429, which is waited out), or the abort reason.
 *
 * session(signal)   -> 'in' | 'out' | { retryAfter }   (GET /user: alive, gone, or alive but throttled)
 * adfsToken(signal) -> a fresh one-time token from the ADFS frame
 * login(token)      -> POST /login
 * lock(task, signal) runs task while no other tab runs its own; sleep(ms, signal) waits.
 * onStep({ step, until }) reports 'checking' | 'waiting' | 'signing-in' | 'throttled' (until = when the wait ends).
 */
export async function signInWithAdfs({ gate, session, adfsToken, login, lock = (task) => task(), sleep, now = Date.now, onStep = () => {}, force = false, signal }) {
  for (;;) {
    signal?.throwIfAborted();
    onStep({ step: 'checking' });
    const current = await session(signal);
    if (current === 'in') return 'signed-in';

    if (current !== 'out') {
      // Still signed in, only too many requests: wait it out, then look again.
      const until = now() + retryAfterMs(current?.retryAfter);
      onStep({ step: 'throttled', until });
      await sleep(until - now(), signal);
      continue;
    }

    if (!force && gate.justSignedIn(now())) return 'paused';

    const wait = gate.waitMs(now());
    if (wait > 0) {
      const until = gate.blockedUntil(now());
      onStep(until ? { step: 'throttled', until } : { step: 'waiting' });
      await sleep(wait, signal);
      // Another tab may have signed in meanwhile: start over from the session check.
      continue;
    }

    signal?.throwIfAborted();
    onStep({ step: 'waiting' });
    const token = await adfsToken(signal);

    const outcome = await lock(async () => {
      // Whoever held the turn before us may have signed in, or been told to wait.
      if (gate.waitMs(now()) > 0) return 'again';
      if ((await session(signal)) !== 'out') return 'again';
      signal?.throwIfAborted();
      onStep({ step: 'signing-in' });
      gate.started(now());
      try {
        await login(token);
      } catch (error) {
        if (!(error instanceof ApiError && error.throttled)) throw error;
        gate.throttled(now(), error.retryAfter);
        return 'again';
      }
      gate.signedIn(now());
      return 'signed-in';
    }, signal);

    if (outcome === 'signed-in') return outcome;
  }
}

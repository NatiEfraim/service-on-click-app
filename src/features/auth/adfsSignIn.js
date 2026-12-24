import { ApiError, retryAfterMs } from '@/lib/api/client';

const STORE_KEY = 'soc:login-gate';
export const MIN_GAP_MS = 5_000;
export const LOOP_WINDOW_MS = 30_000;
const MAX_WAIT_MS = 10 * 60_000;

function browserStorage() {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

const time = (value) => (Number.isFinite(value) ? value : null);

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
      broken = true;
    }
  };

  return {
    waitMs(now) {
      const { startedAt, blockedUntil } = read();
      const gap = time(startedAt) === null ? 0 : Math.min(MIN_GAP_MS, startedAt + MIN_GAP_MS - now);
      const blocked = time(blockedUntil) === null ? 0 : Math.min(MAX_WAIT_MS, blockedUntil - now);
      return Math.max(0, gap, blocked);
    },
    blockedUntil(now) {
      const until = time(read().blockedUntil);
      return until !== null && until > now ? Math.min(until, now + MAX_WAIT_MS) : null;
    },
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

export async function signInWithAdfs({ gate, session, adfsToken, login, lock = (task) => task(), sleep, now = Date.now, onStep = () => {}, force = false, signal }) {
  for (;;) {
    signal?.throwIfAborted();
    onStep({ step: 'checking' });
    const current = await session(signal);
    if (current === 'in') return 'signed-in';

    if (current !== 'out') {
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
      continue;
    }

    signal?.throwIfAborted();
    onStep({ step: 'waiting' });
    const token = await adfsToken(signal);

    const outcome = await lock(async () => {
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

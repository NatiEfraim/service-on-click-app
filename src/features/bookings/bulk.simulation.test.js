import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { BULK_MAX, bulkActions, canBulkSelect, NOT_OFFERED, pickAll, retryTargets, runBulkMove, togglePick } from './bulk';

/**
 * Randomised simulations of the bulk decisions against a fake server that behaves like the management API's status
 * move: a version check (409), an Idempotency-Key that replays the first result, a per-user rate limit (429, with or
 * without Retry-After), refusals (403 / 422), server errors and lost connections that may come after the move was
 * already applied. Each scenario is seeded, so a failure names a seed that replays it exactly.
 */

/** A small seeded random generator (mulberry32). */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The moves a booking may offer, as the workflow builds them (Workflow::availableActions). */
const MOVE_SETS = [
  [17, 18, 19], // control officer
  [17, 18, 8, 9, 10, 19], // control officer, transport
  [15, 16, 19], // vice approver
  [3, 4, 19], // approver
  [3, 4, 8, 9, 10, 19], // approver, transport
  [3, 4], // waiting for the external party / infosec / ICT
  [11, 12], // barber
  [5, 7], // after the final approval
  [101, 104], // a route type (101 asks for fields)
];
const REQUIRED_COMMENT = new Set([4, 7, 12, 16, 18]);
const LABELS = { 3: 'אישור סופי', 4: 'דחייה סופית', 5: 'סיום קריאה', 7: 'ביטול קריאה', 8: 'העבר לממתין לקבצים מהלקוח', 9: 'העבר לממתין לאישור ספק', 10: 'העבר לממתין למספר ספק', 11: 'אישור על ידי הספר', 12: 'דחייה על ידי הספר', 15: 'אישור והעברה למפקד התחום', 16: 'דחייה', 17: 'אישור והעברה לגורם המטפל', 18: 'דחייה', 19: 'העבר לממתין לגורם חיצוני', 101: 'קביעת תחקיר', 104: 'העברה לאישור' };

function randomBooking(random, serial) {
  const moves = MOVE_SETS[Math.floor(random() * MOVE_SETS.length)];
  return {
    serial_number: serial,
    uuid: `uuid-${serial}`,
    booking_type_id: moves.includes(101) ? 14 : 1 + Math.floor(random() * 12),
    version: 1 + Math.floor(random() * 5),
    has_conflict: random() < 0.05,
    actions: moves.map((status_id) => ({
      status_id,
      label: LABELS[status_id],
      comment_required: REQUIRED_COMMENT.has(status_id),
      enabled: random() < 0.95,
      required_fields: status_id === 101 ? [7] : [],
      clears_fields: status_id === 104 && random() < 0.5 ? [9] : [],
    })),
  };
}

/** A fake management API: the status move of each booking, with its version, keys and failures drawn from `random`. */
function fakeServer(random, bookings, { failRate = 0.35, maxDelay = 3 } = {}) {
  const state = new Map(bookings.map((booking) => [booking.uuid, { version: booking.version, applied: 0, moved: false }]));
  const replays = new Map(); // key -> { hash, result }
  let inFlight = 0;
  let mostInFlight = 0;
  let calls = 0;

  async function send(id, body, key) {
    calls += 1;
    inFlight += 1;
    mostInFlight = Math.max(mostInFlight, inFlight);
    try {
      await new Promise((resolve) => setTimeout(resolve, Math.floor(random() * maxDelay)));
      const hash = JSON.stringify([id, body]);
      const replay = replays.get(key);
      if (replay) {
        if (replay.hash !== hash) throw new ApiError(422, 'מפתח הפעולה כבר שימש לפעולה אחרת.');
        return replay.result;
      }
      const roll = random();
      if (roll < failRate * 0.25) throw new ApiError(429, 'בקשות מרובות לשרת', {}, random() < 0.5 ? Math.floor(random() * 3) : null);
      if (roll < failRate * 0.4) throw new ApiError(0, 'אין תקשורת עם השרת.'); // lost before arriving
      if (roll < failRate * 0.5) throw new ApiError(403, 'הבקשה לא ניתנת לביצוע.');
      if (roll < failRate * 0.6) throw new ApiError(500, 'אירעה שגיאה בשרת.');
      const booking = state.get(id);
      if (booking.moved || body.version !== booking.version) throw new ApiError(409, 'הנתונים השתנו בינתיים.');
      // applied
      booking.version += 1;
      booking.moved = true;
      booking.applied += 1;
      const result = { message: 'הקריאה עודכנה.' };
      replays.set(key, { hash, result });
      // the answer may still be lost on its way back (applied, but the client sees a failure)
      if (roll < failRate * 0.7) throw new ApiError(0, 'אין תקשורת עם השרת.');
      if (roll < failRate * 0.75) throw new ApiError(502, 'אירעה שגיאה בשרת.');
      return result;
    } finally {
      inFlight -= 1;
    }
  }

  return {
    send,
    state,
    get mostInFlight() {
      return mostInFlight;
    },
    get calls() {
      return calls;
    },
    /** The list after a reload: each booking with its version now, and no moves once it moved. */
    reload: (bookings) =>
      bookings.map((booking) => {
        const now = state.get(booking.uuid);
        return { ...booking, version: now.version, actions: now.moved ? [] : booking.actions };
      }),
  };
}

let keyCounter = 0;
const newKey = () => `key-${(keyCounter += 1)}`;
const instant = async () => {};

describe('simulation: one bulk run and its retries against a flaky server', () => {
  it('never applies a move twice, never throws, and accounts for every booking (500 seeded scenarios)', { timeout: 120_000 }, async () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      const random = seeded(seed);
      const count = 1 + Math.floor(random() * BULK_MAX);
      const bookings = Array.from({ length: count }, (_, i) => randomBooking(random, 1000 + i));
      const server = fakeServer(random, bookings, { failRate: random() * 0.8 });
      // the user picks a move every target offers (here: the first booking's first bulk move, on those that offer it)
      const moves = bulkActions(bookings.filter(canBulkSelect));
      if (!moves.length) continue;
      const action = moves[Math.floor(random() * moves.length)];
      const attempts = new Map();
      const moved = new Set();

      let targets = action.targets;
      let failures = [];
      for (let round = 0; round < 6 && targets.length; round += 1) {
        const outcome = await runBulkMove({ targets, action, comment: 'הערה', attempts, send: server.send, newKey, sleep: instant });
        // every target is either moved or failed, exactly once
        const seen = [...outcome.moved, ...outcome.failures.map((failure) => failure.booking.serial_number)];
        expect(seen.sort(), `seed ${seed} round ${round}`).toEqual(targets.map((booking) => booking.serial_number).sort());
        for (const serial of outcome.moved) moved.add(serial);
        failures = outcome.failures;
        // the list reloads; a retry goes to the failed ones as the list has them now
        const live = server.reload(action.targets).filter((booking) => booking.actions.some((one) => one.status_id === action.status_id));
        targets = retryTargets(failures, live);
      }

      for (const booking of action.targets) {
        const now = server.state.get(booking.uuid);
        // the Idempotency-Key and the version check together: a move lands at most once
        expect(now.applied, `seed ${seed}: booking ${booking.serial_number} applied twice`).toBeLessThanOrEqual(1);
        // what the user was told moved really moved
        if (moved.has(booking.serial_number)) expect(now.moved, `seed ${seed}`).toBe(true);
      }
      // never more than 3 requests at once
      expect(server.mostInFlight, `seed ${seed}`).toBeLessThanOrEqual(3);
    }
  });

  it('a lost answer after the move landed is reported as moved on the retry, not as a failure (the key replays)', async () => {
    const booking = { serial_number: 1, uuid: 'u1', version: 3, actions: [{ status_id: 3, label: 'אישור סופי' }] };
    let applied = 0;
    const seen = new Map();
    let first = true;
    const send = async (id, body, key) => {
      if (seen.has(key)) return seen.get(key);
      applied += 1;
      seen.set(key, { message: 'ok' });
      if (first) {
        first = false;
        throw new ApiError(0, 'אין תקשורת עם השרת.');
      }
      return { message: 'ok' };
    };
    const attempts = new Map();
    const action = { status_id: 3 };
    const one = await runBulkMove({ targets: [booking], action, comment: '', attempts, send, newKey, sleep: instant });
    expect(one.failures).toHaveLength(1);
    // the list did not change (the client never heard back), so the retry sends the same body with the same key
    const two = await runBulkMove({ targets: retryTargets(one.failures, [booking]), action, comment: '', attempts, send, newKey, sleep: instant });
    expect(two.moved).toEqual([1]);
    expect(applied).toBe(1);
  });

  it('a 409 ends the attempt: the retry, with the reloaded version, gets a new key', async () => {
    const keys = [];
    let calls = 0;
    const send = async (id, body, key) => {
      keys.push(key);
      calls += 1;
      if (calls === 1) throw new ApiError(409, 'הנתונים השתנו בינתיים.');
      return { message: 'ok' };
    };
    const attempts = new Map();
    const booking = { serial_number: 1, uuid: 'u1', version: 3, actions: [{ status_id: 3 }] };
    const one = await runBulkMove({ targets: [booking], action: { status_id: 3 }, comment: '', attempts, send, newKey, sleep: instant });
    const two = await runBulkMove({ targets: retryTargets(one.failures, [{ ...booking, version: 4 }]), action: { status_id: 3 }, comment: '', attempts, send, newKey, sleep: instant });
    expect(two.moved).toEqual([1]);
    expect(keys[0]).not.toBe(keys[1]);
  });

  it('a failed booking that no longer offers the move fails on the retry without being sent', async () => {
    let calls = 0;
    const send = async () => {
      calls += 1;
      throw new ApiError(403, 'הבקשה לא ניתנת לביצוע.');
    };
    const booking = { serial_number: 1, uuid: 'u1', version: 1, actions: [{ status_id: 3 }] };
    const one = await runBulkMove({ targets: [booking], action: { status_id: 3 }, comment: '', attempts: new Map(), send, newKey, sleep: instant });
    // after the reload the booking is no longer among the move's bookings
    const two = await runBulkMove({ targets: retryTargets(one.failures, []), action: { status_id: 3 }, comment: '', attempts: new Map(), send, newKey, sleep: instant });
    expect(calls).toBe(1);
    expect(two.failures[0].message).toBe(NOT_OFFERED);
  });

  it('25 bookings through a server that rate-limits every other call still all move, at most 3 at a time', async () => {
    const bookings = Array.from({ length: BULK_MAX }, (_, i) => ({ serial_number: i, uuid: `u${i}`, version: 1, actions: [{ status_id: 3 }] }));
    let inFlight = 0;
    let most = 0;
    let calls = 0;
    const waits = [];
    const send = async () => {
      calls += 1;
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 1));
      inFlight -= 1;
      if (calls % 2 === 0) throw new ApiError(429, 'בקשות מרובות לשרת', {}, 2);
      return { message: 'ok' };
    };
    const outcome = await runBulkMove({ targets: bookings, action: { status_id: 3 }, comment: '', attempts: new Map(), send, newKey, sleep: async (s) => waits.push(s) });
    expect(outcome.moved).toHaveLength(BULK_MAX);
    expect(most).toBeLessThanOrEqual(3);
    expect(waits.every((s) => s === 2)).toBe(true);
  });
});

describe('simulation: the bar offers exactly what can be sent', () => {
  it('every move goes only to bookings that offer it, enabled and without per-booking fields (1500 random picks)', { timeout: 120_000 }, () => {
    for (let seed = 1; seed <= 1500; seed += 1) {
      const random = seeded(seed);
      const bookings = Array.from({ length: 1 + Math.floor(random() * BULK_MAX) }, (_, i) => randomBooking(random, i)).filter(canBulkSelect);
      const moves = bulkActions(bookings, (id) => `סטטוס ${id}`);
      const ids = moves.map((move) => move.status_id);
      // one button per target status
      expect(new Set(ids).size, `seed ${seed}`).toBe(ids.length);
      // two buttons never read the same
      const labels = moves.map((move) => move.label);
      expect(new Set(labels).size, `seed ${seed}: ${labels}`).toBe(labels.length);
      for (const move of moves) {
        expect(move.targets.length, `seed ${seed}`).toBeGreaterThan(0);
        for (const booking of move.targets) {
          const own = booking.actions.find((one) => one.status_id === move.status_id);
          expect(own, `seed ${seed}`).toBeTruthy();
          expect(own.enabled, `seed ${seed}`).not.toBe(false);
          expect(own.required_fields, `seed ${seed}`).toEqual([]);
          expect(booking.has_conflict, `seed ${seed}`).toBe(false);
        }
        // a required comment on any target makes the bulk comment required
        expect(move.comment_required, `seed ${seed}`).toBe(move.targets.some((booking) => booking.actions.find((one) => one.status_id === move.status_id).comment_required));
      }
      // nothing that could be sent is missing
      for (const booking of bookings) {
        for (const own of booking.actions) {
          if (own.enabled !== false && !own.required_fields.length) {
            expect(ids, `seed ${seed}`).toContain(own.status_id);
            expect(moves.find((move) => move.status_id === own.status_id).targets, `seed ${seed}`).toContain(booking);
          }
        }
      }
    }
  });
});

describe('simulation: picking', () => {
  it('random clicks, "all" and rows leaving the list never pick more than 25 nor a booking that is not there (5000 steps)', () => {
    const random = seeded(42);
    let list = Array.from({ length: 60 }, (_, i) => i);
    let picked = new Set();
    let nextSerial = 60;
    for (let step = 0; step < 5000; step += 1) {
      const roll = random();
      const available = new Set(list);
      if (roll < 0.7) picked = togglePick(picked, list[Math.floor(random() * list.length)], available);
      else if (roll < 0.8) picked = pickAll(picked, list);
      else if (roll < 0.9) {
        // a reload: some bookings leave (decided elsewhere), new ones arrive
        list = list.filter(() => random() > 0.15);
        while (list.length < 30) list.push((nextSerial += 1));
      } else picked = togglePick(picked, 99999, available); // a booking not in the list
      const now = new Set(list);
      const counted = [...picked].filter((serial) => now.has(serial));
      expect(counted.length, `step ${step}`).toBeLessThanOrEqual(BULK_MAX);
      expect(picked.has(99999), `step ${step}`).toBe(false);
    }
  });

  it('a booking that left the list frees its place for a new pick', () => {
    const all = Array.from({ length: 30 }, (_, i) => i);
    let picked = pickAll(new Set(), all); // 0..24
    expect(picked.size).toBe(BULK_MAX);
    // 0 is decided elsewhere and leaves the list; 25 can now be picked
    const available = new Set(all.filter((serial) => serial !== 0));
    picked = togglePick(picked, 25, available);
    expect(picked.has(25)).toBe(true);
    expect(picked.size).toBe(BULK_MAX);
  });

  it('"all" picks the first 25, and clears once they are all picked', () => {
    const list = Array.from({ length: 40 }, (_, i) => i);
    const once = pickAll(new Set([39]), list);
    expect([...once]).toEqual(list.slice(0, BULK_MAX));
    expect(pickAll(once, list).size).toBe(0);
  });
});

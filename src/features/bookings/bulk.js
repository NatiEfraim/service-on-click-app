import { ApiError } from '@/lib/api/client';
import { actionBlock, hasOpenConflict, orderedActions } from '@/lib/booking-actions';
import { actionTone } from '@/lib/labels';

/**
 * Deciding several bookings at once, with the API's one-booking move (POST /bookings/{uuid}/status) sent once per
 * booking: there is no bulk endpoint, and none is needed. The cap keeps a whole run (plus the reload after it) far under
 * the server's per-user rate limit (100 requests a minute by default).
 */
export const BULK_MAX = 25;
/** How many moves are in flight at once. */
export const BULK_CONCURRENCY = 3;
/** A 429 without a Retry-After header waits this long (seconds). */
const DEFAULT_WAIT_S = 5;
/** A booking that keeps getting 429 gives up after this many waits (and is listed as failed, to retry). */
const MAX_WAITS = 6;

/** Whether a booking can be part of a bulk move at all (an open sync conflict blocks every move until it is settled). */
export const canBulkSelect = (booking) => !hasOpenConflict(booking) && orderedActions(booking).some((action) => isBulkAction(booking, action));

/** A move that fits a bulk run: enabled, and asking for nothing per booking (a route type's interview place / date / time). */
function isBulkAction(booking, action) {
  return !actionBlock(booking, action).disabled && !(action.required_fields ?? []).length;
}

/** The order of the bar's buttons: moving forward, holds and the external party, back, then the rejections. */
const TONE_ORDER = ['primary', 'hold', 'secondary', 'danger'];

/**
 * Every move at least one selected booking offers, by target status, each with the bookings that offer it (`targets`):
 * the workflow gives each booking its own moves by its stage, the user's role and its type (the control officer's 17 / 18,
 * the vice approver's 15 / 16, the final 3 / 4, the transport holds 8-10, the external party 19, the barber's 11 / 12,
 * the closing 5 / 7, a route type's own moves), so a mixed selection offers a mixed set, and a move is sent only to the
 * bookings that offer it. A comment is required when any target requires it; `clearsFields` marks a move that clears
 * handler fields on any target. Two different moves with the same label (the control officer's and the vice
 * approver's "דחייה") get the target status's name after it (`statusLabel`).
 */
export function bulkActions(bookings, statusLabel = (id) => String(id)) {
  const byStatus = new Map();
  for (const booking of bookings) {
    for (const action of orderedActions(booking)) {
      if (!isBulkAction(booking, action)) continue;
      const found = byStatus.get(action.status_id);
      if (found) {
        found.targets.push(booking);
        found.comment_required ||= Boolean(action.comment_required);
        found.clearsFields ||= (action.clears_fields ?? []).length > 0;
      } else {
        byStatus.set(action.status_id, {
          ...action,
          comment_required: Boolean(action.comment_required),
          clearsFields: (action.clears_fields ?? []).length > 0,
          targets: [booking],
        });
      }
    }
  }
  const moves = [...byStatus.values()];
  const labelCount = new Map();
  for (const move of moves) labelCount.set(move.label, (labelCount.get(move.label) ?? 0) + 1);
  return moves
    .map((move) => (labelCount.get(move.label) > 1 ? { ...move, label: `${move.label} (${statusLabel(move.status_id)})` } : move))
    .map((move, index) => ({ move, index, rank: TONE_ORDER.indexOf(actionTone(move)) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ move }) => move);
}

const pause = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

/**
 * Runs `send(item)` for every item, `concurrency` at a time. A 429 waits what the server asked (Retry-After) and sends
 * that item again; any other failure is that item's result. Never throws: resolves to [{ item, ok, value | error }] in
 * the items' order. `onStart(item)` reports an item as it is sent, `onSettled(result)` as it ends, `onWaiting(seconds |
 * null)` a throttle pause.
 */
export async function runEach(items, send, { concurrency = BULK_CONCURRENCY, onStart, onSettled, onWaiting, sleep = pause } = {}) {
  const results = new Array(items.length);
  let next = 0;

  async function one(item) {
    for (let waits = 0; ; waits += 1) {
      try {
        return { item, ok: true, value: await send(item) };
      } catch (raw) {
        const error = raw instanceof ApiError ? raw : new ApiError(0, 'הפעולה נכשלה.');
        if (!error.throttled || waits >= MAX_WAITS) return { item, ok: false, error };
        const seconds = error.retryAfter ?? DEFAULT_WAIT_S;
        onWaiting?.(seconds);
        await sleep(seconds);
        onWaiting?.(null);
      }
    }
  }

  async function worker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      onStart?.(items[index]);
      results[index] = await one(items[index]);
      onSettled?.(results[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

/**
 * The pick after clicking one booking's box: in or out; a new one only while fewer than BULK_MAX are picked. Serials
 * that are no longer in the list (`available`, the serials that can be picked now) are dropped first, so a booking that
 * left the list never holds a place.
 */
export function togglePick(picked, serial, available) {
  const next = new Set([...picked].filter((one) => available.has(one)));
  if (next.has(serial)) next.delete(serial);
  else if (available.has(serial) && next.size < BULK_MAX) next.add(serial);
  return next;
}

/** The "all" box: the first BULK_MAX bookings that can be picked (`selectableSerials`, in list order), or none once they all are. */
export function pickAll(picked, selectableSerials) {
  const first = selectableSerials.slice(0, BULK_MAX);
  const all = first.length > 0 && first.every((serial) => picked.has(serial));
  return all ? new Set() : new Set(first);
}

/** A booking that no longer offers the move: often because it already moved (an answer lost on its way back) or someone else decided it. */
/** The comment a booking is sent with: its own (`comments`, by serial) when it has one, else the shared one. */
export const commentFor = (booking, shared, comments = {}) => (Object.hasOwn(comments, booking.serial_number) ? comments[booking.serial_number] : shared);

export const NOT_OFFERED = 'הקריאה כבר לא ממתינה לפעולה הזו - ייתכן שהיא כבר עודכנה. אפשר לבדוק אותה ברשימה.';

/**
 * One bulk run of `action` (its status_id) over `targets`, each sent with `send(id, body, key)`: with `comment`, or the
 * booking's own comment when `comments` (serial -> text) has one
 * (bookingsApi.changeStatus). `attempts` (a Map kept across runs) holds each booking's Idempotency-Key with the body it
 * was sent with: a retry of the same body reuses it (the first try may have arrived), a changed body gets a new one, and
 * a server answer under 500 ends the attempt. A booking that no longer offers the move fails without being sent.
 * Resolves to { moved: [serial], failures: [{ booking, message }] }; never throws.
 */
export async function runBulkMove({ targets, action, comment, comments = {}, attempts, send, newKey, ...options }) {
  const results = await runEach(
    targets,
    async (booking) => {
      const offered = (booking.actions ?? []).some((one) => one.status_id === action.status_id);
      if (!offered) throw new ApiError(422, NOT_OFFERED);
      const text = (commentFor(booking, comment, comments) ?? '').trim();
      const body = { status_id: action.status_id, version: booking.version, comment: text || null };
      const fingerprint = JSON.stringify(body);
      const id = booking.uuid ?? booking.serial_number;
      const attempt = attempts.get(id);
      const key = attempt?.fingerprint === fingerprint ? attempt.key : newKey();
      attempts.set(id, { key, fingerprint });
      try {
        return await send(id, body, key);
      } catch (error) {
        if (error instanceof ApiError && !error.offline && error.status < 500) attempts.delete(id);
        throw error;
      }
    },
    options,
  );
  return {
    moved: results.filter((result) => result.ok).map((result) => result.item.serial_number),
    failures: results.filter((result) => !result.ok).map((result) => ({ booking: result.item, message: result.error.message })),
  };
}

/**
 * The bookings a retry goes to: each failed one as the list has it now (`live`, a fresh version after the reload). One
 * that is no longer among the move's bookings keeps its old copy with no moves, so it fails as "not offered" unsent.
 */
export function retryTargets(failures, live) {
  const fresh = new Map(live.map((booking) => [booking.serial_number, booking]));
  return failures.map(({ booking }) => fresh.get(booking.serial_number) ?? { ...booking, actions: [] });
}

import { ApiError } from '@/lib/api/client';
import { actionBlock, hasOpenConflict, orderedActions } from '@/lib/booking-actions';
import { isCancellationRequest, isHoldStatus } from '@/lib/booking-workflow';
import { actionTone, COMMENT_MAX } from '@/lib/labels';
import { lacksSupplierDetails } from '@/lib/supplier-details';

export const BULK_MAX = 25;
export const BULK_CONCURRENCY = 3;
const DEFAULT_WAIT_S = 5;
const MAX_WAITS = 6;

export const canBulkSelect = (booking) => !hasOpenConflict(booking) && orderedActions(booking).some((action) => isBulkAction(booking, action));

function isBulkAction(booking, action) {
  return !actionBlock(booking, action).disabled && !(action.required_fields ?? []).length && !lacksSupplierDetails(action);
}

const moveKey = (booking, action) => (isCancellationRequest(booking.status_id) ? `cancellation-${action.direction}` : String(action.status_id));

export const actionIn = (booking, move) => (booking.actions ?? []).find((action) => moveKey(booking, action) === (move.key ?? String(move.status_id)));

export const commentMaxOf = (bookings, move) => Math.min(COMMENT_MAX, ...bookings.map((booking) => actionIn(booking, move)?.comment_max_length ?? COMMENT_MAX));

const TONE_ORDER = ['primary', 'hold', 'secondary', 'danger'];

export function bulkActions(bookings, statusLabel = (id) => String(id)) {
  const byKey = new Map();
  for (const booking of bookings) {
    for (const action of orderedActions(booking)) {
      const lacksDetails = lacksSupplierDetails(action);
      if (!lacksDetails && !isBulkAction(booking, action)) continue;
      const key = moveKey(booking, action);
      const move = byKey.get(key) ?? { ...action, key, comment_required: false, clearsFields: false, targets: [], lacking: 0 };
      byKey.set(key, move);
      if (lacksDetails) {
        move.lacking += 1;
        continue;
      }
      move.targets.push(booking);
      move.comment_required ||= Boolean(action.comment_required);
      move.clearsFields ||= (action.clears_fields ?? []).length > 0;
    }
  }
  const moves = [...byKey.values()];
  const labelCount = new Map();
  for (const move of moves) labelCount.set(move.label, (labelCount.get(move.label) ?? 0) + 1);
  return moves
    .map((move) => (labelCount.get(move.label) > 1 ? { ...move, label: `${move.label} (${statusLabel(move.status_id)})` } : move))
    .map((move, index) => ({ move, index, rank: TONE_ORDER.indexOf(actionTone(move)) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ move }) => move);
}

export const lackingText = (count) =>
  count === 1 ? 'בקריאה אחת מהנבחרות חסרים פרטים שחובה למלא לפני הסיום' : `ב-${count} מהנבחרות חסרים פרטים שחובה למלא לפני הסיום`;

export function leavingSerials(moved, bookings, statusId) {
  const typeOf = new Map(bookings.map((booking) => [booking.serial_number, booking.booking_type_id]));
  return moved.filter((serial) => !isHoldStatus(statusId, typeOf.get(serial)));
}

const pause = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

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

export function togglePick(picked, serial, available) {
  const next = new Set([...picked].filter((one) => available.has(one)));
  if (next.has(serial)) next.delete(serial);
  else if (available.has(serial) && next.size < BULK_MAX) next.add(serial);
  return next;
}

export function pickAll(picked, selectableSerials) {
  const first = selectableSerials.slice(0, BULK_MAX);
  const all = first.length > 0 && first.every((serial) => picked.has(serial));
  return all ? new Set() : new Set(first);
}

export const commentFor = (booking, shared, comments = {}) => (Object.hasOwn(comments, booking.serial_number) ? comments[booking.serial_number] : shared);

export const NOT_OFFERED = 'הקריאה כבר לא ממתינה לפעולה הזו - ייתכן שהיא כבר עודכנה. אפשר לבדוק אותה ברשימה.';

export async function runBulkMove({ targets, action, comment, comments = {}, attempts, send, newKey, ...options }) {
  const results = await runEach(
    targets,
    async (booking) => {
      const offered = actionIn(booking, action);
      if (!offered) throw new ApiError(422, NOT_OFFERED);
      const text = (commentFor(booking, comment, comments) ?? '').trim();
      const body = { status_id: offered.status_id, version: booking.version, comment: text || null };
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

export function retryTargets(failures, live) {
  const fresh = new Map(live.map((booking) => [booking.serial_number, booking]));
  return failures.map(({ booking }) => fresh.get(booking.serial_number) ?? { ...booking, actions: [] });
}

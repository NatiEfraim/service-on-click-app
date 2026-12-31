import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { bulkActions, canBulkSelect, commentMaxOf, lackingText, leavingSerials, runBulkMove, runEach } from './bulk';

const action = (status_id, extra = {}) => ({ status_id, label: String(status_id), comment_required: false, ...extra });
const booking = (serial, actions, extra = {}) => ({ serial_number: serial, booking_type_id: 1, actions, ...extra });

describe('bulkActions', () => {
  const ids = (moves) => moves.map((move) => move.status_id);
  const targets = (moves, status) => moves.find((move) => move.status_id === status).targets.map((one) => one.serial_number);

  it('offers every move any picked booking offers, each with the bookings that offer it', () => {
    const officer = booking(1, [action(17, { label: 'אישור והעברה לגורם המטפל' }), action(18, { label: 'דחייה' }), action(19, { label: 'העבר לממתין לגורם חיצוני' })]);
    const commander = booking(2, [action(3, { label: 'אישור סופי' }), action(4, { label: 'דחייה סופית' }), action(19, { label: 'העבר לממתין לגורם חיצוני' })]);
    const moves = bulkActions([officer, commander]);
    expect(ids(moves).sort((a, b) => a - b)).toEqual([3, 4, 17, 18, 19]);
    expect(targets(moves, 19)).toEqual([1, 2]);
    expect(targets(moves, 17)).toEqual([1]);
    expect(targets(moves, 3)).toEqual([2]);
  });

  it('puts the moves forward first and the rejections last', () => {
    const one = booking(1, [action(4), action(3), action(8), action(19)]);
    const moves = bulkActions([one]);
    expect(moves[0].status_id).toBe(3);
    expect(moves.at(-1).status_id).toBe(4);
  });

  it('merges one target status under one button (an infosec request labels 3 its own way)', () => {
    const route = booking(1, [action(3, { label: 'אישור סופי' })]);
    const infosec = booking(2, [action(3, { label: 'אישור הבקשה' })], { booking_type_id: 15 });
    const moves = bulkActions([route, infosec]);
    expect(moves).toHaveLength(1);
    expect(targets(moves, 3)).toEqual([1, 2]);
  });

  it('tells apart two moves that share a label by their target status', () => {
    const officer = booking(1, [action(18, { label: 'דחייה' })]);
    const vice = booking(2, [action(16, { label: 'דחייה' })]);
    const names = { 16: 'נדחה ע"י מש"ק', 18: 'נדחה ע"י קצין בקרה' };
    expect(bulkActions([officer, vice], (id) => names[id]).map((move) => move.label).sort()).toEqual(['דחייה (נדחה ע"י מש"ק)', 'דחייה (נדחה ע"י קצין בקרה)']);
  });

  it('asks for a comment when any target requires it', () => {
    const a = booking(1, [action(4)]);
    const b = booking(2, [action(4, { comment_required: true })]);
    expect(bulkActions([a, b])[0].comment_required).toBe(true);
  });

  it('leaves a booking out of a move that is disabled on it, and every booking out of a move that asks for fields', () => {
    const a = booking(1, [action(3), action(101, { required_fields: [7] })]);
    const b = booking(2, [action(3, { enabled: false })]);
    const moves = bulkActions([a, b]);
    expect(ids(moves)).toEqual([3]);
    expect(targets(moves, 3)).toEqual([1]);
  });

  it('marks a move that clears handler fields on any target', () => {
    const a = booking(1, [action(102)]);
    const b = booking(2, [action(102, { clears_fields: [5] })]);
    expect(bulkActions([a, b])[0].clearsFields).toBe(true);
  });

  it('offers nothing for an empty selection', () => {
    expect(bulkActions([])).toEqual([]);
  });
});

describe('requests to cancel (20) in a bulk move', () => {
  const asked = (serial, before) => booking(serial, [
    action(6, { label: 'אישור הביטול', direction: 'close', comment_max_length: 86 }),
    action(before, { label: 'דחיית הביטול', direction: 'reject', comment_required: true, comment_max_length: 86 }),
  ], { booking_type_id: 11, status_id: 20, uuid: `u${serial}`, version: 1 });
  const waiting = (serial) => booking(serial, [action(3, { label: 'אישור סופי', direction: 'forward' }), action(4, { label: 'דחייה סופית', direction: 'close', comment_required: true })], { booking_type_id: 11, status_id: 15, uuid: `u${serial}`, version: 1 });
  const summary = (moves) => Object.fromEntries(moves.map((move) => [move.label, move.targets.map((one) => one.serial_number)]));

  it('refuses them in one move, apart from the final approval that has the same target', () => {
    const moves = bulkActions([asked(1, 3), waiting(2), asked(3, 15), asked(4, 1)]);
    expect(summary(moves)).toEqual({ 'אישור הביטול': [1, 3, 4], 'דחיית הביטול': [1, 3, 4], 'אישור סופי': [2], 'דחייה סופית': [2] });
    expect(moves.find((move) => move.label === 'אישור סופי').comment_required).toBe(false);
    expect(new Set(moves.map((move) => move.key)).size).toBe(moves.length);
  });

  it('returns each booking to its own status, and approves the others only', async () => {
    const bookings = [asked(1, 3), waiting(2), asked(3, 15), asked(4, 1)];
    const run = async (label, targets = bookings) => {
      const sent = {};
      const { failures } = await runBulkMove({ targets, action: bulkActions(bookings).find((move) => move.label === label), comment: 'סיבה', attempts: new Map(), send: async (id, body) => { sent[id] = body.status_id; }, newKey: () => 'k', sleep: async () => {} });
      return [sent, failures.map((failure) => failure.booking.serial_number)];
    };
    expect(await run('דחיית הביטול')).toEqual([{ u1: 3, u3: 15, u4: 1 }, [2]]);
    expect(await run('אישור סופי')).toEqual([{ u2: 3 }, [1, 3, 4]]);
    expect(await run('אישור הביטול')).toEqual([{ u1: 6, u3: 6, u4: 6 }, [2]]);
  });

  it('limits the comment to the shortest of its bookings', () => {
    const [final] = bulkActions([waiting(2)]);
    expect(commentMaxOf([waiting(2)], final)).toBe(100);
    expect(commentMaxOf([asked(1, 3), asked(3, 15)], bulkActions([asked(1, 3)]).at(-1))).toBe(86);
    expect(commentMaxOf([], final)).toBe(100);
  });
});

describe('closing bookings that lack details which must be filled', () => {
  const approved = (serial, missing = [], extra = {}) => booking(serial, [
    action(5, { label: 'סיום', direction: 'close', fills_supplier_details: true, missing_supplier_details: missing, ...extra }),
    action(7, { label: 'ביטול', direction: 'close', comment_required: true, fills_supplier_details: false, missing_supplier_details: [] }),
  ], { booking_type_id: 8, status_id: 3 });
  const closing = (bookings) => bulkActions(bookings).find((move) => move.status_id === 5);
  const serials = (move) => move.targets.map((one) => one.serial_number);

  it('leaves them out of the closing, counts them, and keeps them in the other moves', () => {
    const bookings = [approved(1), approved(2, ['מספר אסמכתא']), approved(3, ['מספר אסמכתא'])];
    expect([serials(closing(bookings)), closing(bookings).lacking]).toEqual([[1], 2]);
    const cancel = bulkActions(bookings).find((move) => move.status_id === 7);
    expect([serials(cancel), cancel.lacking, cancel.comment_required]).toEqual([[1, 2, 3], 0, true]);
  });

  it('keeps the button, with nobody to close, when all of them lack details', () => {
    const move = closing([approved(2, ['מספר אסמכתא'])]);
    expect([move.targets, move.lacking, move.label]).toEqual([[], 1, 'סיום']);
  });

  it('counts them also for whoever waits for the domain commander to fill them', () => {
    const waiting = approved(2, ['מספר אסמכתא'], { fills_supplier_details: false, enabled: false, disabled_reason: 'לפני הסיום מפקד התחום צריך למלא: מספר אסמכתא' });
    expect([serials(closing([approved(1), waiting])), closing([approved(1), waiting]).lacking]).toEqual([[1], 1]);
  });

  it('can still be picked, for a cancellation', () => {
    expect(canBulkSelect(approved(2, ['מספר אסמכתא']))).toBe(true);
    expect(canBulkSelect(booking(3, [action(5, { missing_supplier_details: ['מספר אסמכתא'] })]))).toBe(false);
  });

  it('says how many', () => {
    expect(lackingText(1)).toBe('בקריאה אחת מהנבחרות חסרים פרטים שחובה למלא לפני הסיום');
    expect(lackingText(3)).toBe('ב-3 מהנבחרות חסרים פרטים שחובה למלא לפני הסיום');
  });
});

describe('canBulkSelect', () => {
  it('needs at least one move that fits a bulk run', () => {
    expect(canBulkSelect(booking(1, [action(3)]))).toBe(true);
    expect(canBulkSelect(booking(1, []))).toBe(false);
    expect(canBulkSelect(booking(1, [action(101, { required_fields: [7] })]))).toBe(false);
  });

  it('never selects a booking with an open sync conflict', () => {
    expect(canBulkSelect(booking(1, [action(3)], { has_conflict: true }))).toBe(false);
  });
});

describe('runEach', () => {
  it('returns every item’s result in order, failures included', async () => {
    const send = async (n) => {
      if (n === 2) throw new ApiError(409, 'השתנתה');
      return n * 10;
    };
    const results = await runEach([1, 2, 3], send);
    expect(results.map((r) => r.ok)).toEqual([true, false, true]);
    expect(results[0].value).toBe(10);
    expect(results[1].error.status).toBe(409);
  });

  it('never has more than `concurrency` items in flight', async () => {
    let inFlight = 0;
    let most = 0;
    const send = async () => {
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
    };
    await runEach(Array.from({ length: 10 }, (_, i) => i), send, { concurrency: 3 });
    expect(most).toBe(3);
  });

  it('waits out a 429 for the seconds the server asked, then sends again', async () => {
    let calls = 0;
    const send = async () => {
      calls += 1;
      if (calls === 1) throw new ApiError(429, 'בקשות מרובות', {}, 7);
      return 'done';
    };
    const sleep = vi.fn(async () => {});
    const onWaiting = vi.fn();
    const [result] = await runEach(['x'], send, { sleep, onWaiting });
    expect(result).toMatchObject({ ok: true, value: 'done' });
    expect(sleep).toHaveBeenCalledWith(7);
    expect(onWaiting.mock.calls).toEqual([[7], [null]]);
  });

  it('gives up on an item that stays throttled, and reports it as failed', async () => {
    const send = async () => {
      throw new ApiError(429, 'בקשות מרובות');
    };
    const [result] = await runEach(['x'], send, { sleep: async () => {} });
    expect(result.ok).toBe(false);
    expect(result.error.throttled).toBe(true);
  });

  it('reports each item as it ends', async () => {
    const onSettled = vi.fn();
    await runEach([1, 2], async (n) => n, { onSettled });
    expect(onSettled).toHaveBeenCalledTimes(2);
  });
});

describe('leavingSerials (the rows that leave the list after a bulk move)', () => {
  const rows = [{ serial_number: 1, booking_type_id: 10 }, { serial_number: 2, booking_type_id: 11 }, { serial_number: 3, booking_type_id: 8 }];
  it('keeps the requests that only wait at their stage: every hold, the external party (19) too', () => {
    expect(leavingSerials([1, 2, 3], rows, 19)).toEqual([]);
    expect(leavingSerials([3], rows, 9)).toEqual([]);
    expect(leavingSerials([1, 3], rows, 17)).toEqual([1, 3]);
  });
});

describe('runBulkMove comments', () => {
  it('sends each booking its own comment when it has one, and the shared comment otherwise', async () => {
    const { runBulkMove } = await import('./bulk');
    const sent = {};
    const send = async (id, body) => {
      sent[id] = body.comment;
      return { message: 'ok' };
    };
    const bookings = [1, 2, 3].map((serial) => ({ serial_number: serial, uuid: `u${serial}`, version: 1, actions: [{ status_id: 4 }] }));
    let key = 0;
    await runBulkMove({ targets: bookings, action: { status_id: 4 }, comment: ' הערה משותפת ', comments: { 2: 'הערה נפרדת' }, attempts: new Map(), send, newKey: () => `k${(key += 1)}`, sleep: async () => {} });
    expect(sent).toEqual({ u1: 'הערה משותפת', u2: 'הערה נפרדת', u3: 'הערה משותפת' });
  });

  it('sends no comment when neither is given', async () => {
    const { runBulkMove } = await import('./bulk');
    let body;
    await runBulkMove({ targets: [{ serial_number: 1, uuid: 'u1', version: 1, actions: [{ status_id: 3 }] }], action: { status_id: 3 }, comment: '', attempts: new Map(), send: async (_, b) => { body = b; return {}; }, newKey: () => 'k', sleep: async () => {} });
    expect(body.comment).toBeNull();
  });
});

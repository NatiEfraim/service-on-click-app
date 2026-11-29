'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { bookingsApi } from '@/lib/api/endpoints';
import { invalidateWork } from '@/lib/api/keys';
import { newKey } from '@/lib/id';
import { isHoldStatus } from '@/lib/booking-workflow';
import { actionTone, commentError } from '@/lib/labels';
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { retryTargets, runBulkMove } from './bulk';
import { BulkTargetList } from './BulkTargetList';
import { CommentField } from './CommentField';

/** The colour of the move: a rejection or cancellation red, a hold amber, anything else (approve, pass on) green. */
const toneOf = (action) => {
  const tone = actionTone(action);
  return tone === 'danger' ? 'bad' : tone === 'hold' || isHoldStatus(action.status_id) ? 'hold' : 'ok';
};

/**
 * One move on several bookings (bulk.js), in two panes. Beside the list of the picked bookings (BulkTargetList), what
 * will happen (the statuses they are in now, with how many in each, and the status they move to, in the move's colour),
 * the comment for all of them, and the comment of the booking picked in the list, for it alone (empty: it gets the shared
 * one). Once sent, the list is the progress: each row shows it is waiting, being sent, moved or not, and a failed row
 * picked in the list shows why; the moves go out 3 at a time, waiting out the server's rate limit, and the failed ones
 * can be tried again. `bookings` is the picked bookings that offer this move, live (fresh versions after a reload), out
 * of `pickedCount` picked; `onFinished(serials)` gets the ones that moved, so the list can let go of them; `decideMany`
 * (useStatusAction's) stamps them and slides them out.
 */
export function BulkActionDialog({ bookings, pickedCount = bookings.length, action, decideMany, onClose, onFinished }) {
  const client = useQueryClient();
  const toast = useToast();
  const { statusLabel } = useSession();
  const [comment, setComment] = useState('');
  const [commentProblem, setCommentProblem] = useState('');
  // a booking's own comment (serial -> text); an empty one falls back to the shared comment
  const [own, setOwn] = useState({});
  const [ownProblems, setOwnProblems] = useState({});
  // the booking picked in the list (its own comment, or after the run its result, shows beside the list)
  const [selected, setSelected] = useState(() => bookings[0]?.serial_number ?? null);
  // compose -> running -> done (done again after a retry)
  const [phase, setPhase] = useState('compose');
  // the bookings of the first run, kept on screen while they move (the live selection lets go of the moved ones)
  const [ledger, setLedger] = useState(null);
  // serial -> { state: waiting | sending | ok | fail, message }
  const [states, setStates] = useState({});
  const [waiting, setWaiting] = useState(null);
  const [failures, setFailures] = useState([]);
  // one Idempotency-Key per booking and decision, kept for a retry the server may not have seen (as ActionDialog does)
  const attempts = useRef(new Map());
  // how many moved over all the runs (the first and its retries)
  const movedTotal = useRef(0);

  const tone = toneOf(action);
  const running = phase === 'running';
  const composing = phase === 'compose';
  const shown = ledger ?? bookings;
  const count = shown.length;
  const picked = shown.find((booking) => booking.serial_number === selected) ?? shown[0];

  // the bookings with a comment of their own (not empty), and whether each one's move needs a comment
  const ownComments = Object.fromEntries(Object.entries(own).filter(([, text]) => text.trim()));
  const hasOwn = (booking) => Object.hasOwn(ownComments, booking.serial_number);
  const needsComment = (booking) => Boolean((booking.actions ?? []).find((one) => one.status_id === action.status_id)?.comment_required);
  const sharedTargets = bookings.filter((booking) => !hasOwn(booking));
  const sharedRequired = sharedTargets.some(needsComment);
  const ownCount = bookings.filter(hasOwn).length;

  const setState = (serial, next) => setStates((current) => ({ ...current, [serial]: next }));

  async function run(targets) {
    setPhase('running');
    setFailures([]);
    setLedger((current) => current ?? bookings);
    setStates((current) => ({ ...current, ...Object.fromEntries(targets.map((booking) => [booking.serial_number, { state: 'waiting' }])) }));
    const { moved, failures: failed } = await runBulkMove({
      targets,
      action,
      comment,
      comments: ownComments,
      attempts: attempts.current,
      send: bookingsApi.changeStatus,
      newKey,
      onStart: (booking) => setState(booking.serial_number, { state: 'sending' }),
      onSettled: (result) => setState(result.item.serial_number, result.ok ? { state: 'ok' } : { state: 'fail', message: result.error.message }),
      onWaiting: setWaiting,
    });
    movedTotal.current += moved.length;
    onFinished(moved);
    // the moved rows turn green ✓ / red ✗ and slide out, as after a single decision (a hold only reloads, as there), then
    // one reload for the whole run (not one per booking)
    const settle = decideMany && !isHoldStatus(action.status_id) ? decideMany(moved, tone === 'bad' ? 'bad' : 'ok') : invalidateWork(client);
    if (!failed.length) {
      const total = movedTotal.current;
      toast(total === 1 ? `${action.label}: הקריאה עודכנה.` : `${action.label}: ${total} קריאות עודכנו.`, 'ok');
      onClose();
      return;
    }
    // some failed: the summary waits for the reload, so a retry sends the fresh versions; the first failed one is shown
    await settle;
    setFailures(failed);
    setSelected(failed[0].booking.serial_number);
    setPhase('done');
  }

  function start() {
    const shared = sharedTargets.length ? commentError(comment, sharedRequired) : comment.trim() ? commentError(comment, false) : null;
    const ownFound = {};
    for (const booking of bookings) {
      if (!hasOwn(booking)) continue;
      const problem = commentError(ownComments[booking.serial_number], needsComment(booking));
      if (problem) ownFound[booking.serial_number] = problem;
    }
    setCommentProblem(shared ?? '');
    setOwnProblems(ownFound);
    // an invalid own comment: its booking is picked, so its message shows
    const firstBad = Object.keys(ownFound)[0];
    if (firstBad) setSelected(Number(firstBad));
    if (!shared && !firstBad) void run(bookings);
  }

  function retry() {
    // the failed ones, as the list has them now (a 409 reloaded their version)
    void run(retryTargets(failures, bookings));
  }

  // where the bookings stand now, grouped: "4 ממתין למפקד תחום"
  const fromGroups = [...shown.reduce((groups, booking) => groups.set(booking.status_label, (groups.get(booking.status_label) ?? 0) + 1), new Map())];
  const done = Object.values(states).filter((one) => one.state === 'ok').length;
  const settled = Object.values(states).filter((one) => one.state === 'ok' || one.state === 'fail').length;
  const pickedState = picked ? states[picked.serial_number] : null;
  const pickedName = picked ? picked.owner_name || picked.owner_personal_id || picked.serial_number : '';

  let main;
  let footer;
  if (composing) {
    main = (
      <>
        {pickedCount > count ? (
          <Notice>
            {pickedCount - count === 1 ? 'קריאה אחת מהנבחרות לא ממתינה לפעולה הזו ונשארת מסומנת' : `${pickedCount - count} מהנבחרות לא ממתינות לפעולה הזו ונשארות מסומנות`}, לפעולה אחרת.
          </Notice>
        ) : null}
        {action.clearsFields ? <Notice tone="warn">בחלק מהקריאות יימחקו הפרטים שמילאו הגורמים המטפלים. המטפל נשאר.</Notice> : null}
        {sharedTargets.length ? (
          <CommentField
            label={`${ownCount ? `הערה לשאר ${sharedTargets.length === 1 ? 'הקריאה' : `${sharedTargets.length} הקריאות`}` : 'הערה לכל הקריאות'}${sharedRequired ? ' (חובה)' : ' (רשות)'}`}
            rows={2}
            value={comment}
            onChange={setComment}
            error={commentProblem}
            onError={setCommentProblem}
          />
        ) : (
          <p className="small muted" style={{ margin: 0 }}>לכל הקריאות נכתבה הערה משלה.</p>
        )}
        {picked ? (
          // the picked booking's own comment, for it alone; the key starts a fresh field for each booking
          <div className="bulk-own" key={picked.serial_number}>
            <div className="bulk-own-head">
              <b>הערה ל{pickedName} בלבד</b>
              <span className="small muted">{picked.serial_number}</span>
              {hasOwn(picked) ? (
                <button type="button" className="bulk-own-clear" onClick={() => setOwn(({ [picked.serial_number]: _dropped, ...rest }) => rest)}>
                  ניקוי
                </button>
              ) : null}
            </div>
            <CommentField
              label={`${needsComment(picked) ? 'חובה, ' : ''}ריקה: ההערה ${ownCount && !hasOwn(picked) ? 'לשאר הקריאות' : 'לכל הקריאות'}`}
              rows={2}
              value={own[picked.serial_number] ?? ''}
              onChange={(text) => setOwn((current) => ({ ...current, [picked.serial_number]: text }))}
              error={ownProblems[picked.serial_number] ?? ''}
              onError={(message) => setOwnProblems((current) => ({ ...current, [picked.serial_number]: message }))}
            />
          </div>
        ) : null}
      </>
    );
    footer = (
      <>
        <Button className="bulk-go" variant={tone === 'bad' ? 'danger-solid' : 'primary'} disabled={!count} onClick={start}>
          {action.label} {count === 1 ? 'לקריאה אחת' : `ל-${count} קריאות`}
        </Button>
        <Button onClick={onClose}>ביטול</Button>
      </>
    );
  } else {
    const percent = Object.keys(states).length ? Math.round((settled / Object.keys(states).length) * 100) : 0;
    main = (
      <>
        <div className="bulk-progress" role="status" aria-live="polite">
          <div className="bulk-meter" aria-hidden>
            <span style={{ width: `${percent}%` }} />
          </div>
          <b>
            {running ? `${settled} מתוך ${Object.keys(states).length} טופלו` : `${done ? `${done} עודכנו, ` : ''}${failures.length === 1 ? 'אחת לא עודכנה' : `${failures.length} לא עודכנו`}`}
          </b>
          {waiting ? <span className="small muted">השרת ביקש להמתין, ממשיך בעוד {waiting} שניות</span> : null}
        </div>
        {picked ? (
          <div className={`bulk-own bulk-result${pickedState?.state === 'fail' ? ' is-fail' : ''}`}>
            <div className="bulk-own-head">
              <b>{pickedName}</b>
              <span className="small muted">{picked.serial_number}</span>
            </div>
            <span>
              {pickedState?.state === 'fail' ? pickedState.message : pickedState?.state === 'ok' ? 'עודכנה.' : pickedState?.state === 'sending' ? 'נשלחת עכשיו…' : 'ממתינה לתורה.'}
            </span>
          </div>
        ) : null}
      </>
    );
    footer = running ? (
      <Button loading>שולח…</Button>
    ) : (
      <>
        <Button variant="primary" onClick={retry}>
          ניסיון חוזר {failures.length === 1 ? 'לקריאה אחת' : `ל-${failures.length} קריאות`}
        </Button>
        <Button onClick={onClose}>סגירה</Button>
      </>
    );
  }

  return (
    <Modal title={action.label} onClose={running ? () => {} : onClose} busy={running} footer={footer} wide>
      <div className={`bulk-split tone-${tone}`}>
        <BulkTargetList
          bookings={shown}
          selected={picked?.serial_number}
          onSelect={setSelected}
          comments={own}
          problems={ownProblems}
          states={composing ? null : states}
        />
        <div className="bulk-main">
          {/* what will happen: where the bookings stand now, and where they move */}
          <div className="bulk-decision">
            <div className="bulk-from">
              {fromGroups.map(([label, n]) => (
                <span key={label}>
                  <b>{n}</b> {label}
                </span>
              ))}
            </div>
            <Icon name="right" className="bulk-arrow" />
            <div className="bulk-to">{statusLabel(action.status_id)}</div>
          </div>
          {main}
        </div>
      </div>
    </Modal>
  );
}

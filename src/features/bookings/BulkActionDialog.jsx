'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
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
import { actionIn, commentMaxOf, lackingText, leavingSerials, retryTargets, runBulkMove } from './bulk';
import { BulkTargetList } from './BulkTargetList';
import { CommentField } from './CommentField';
import { UNDO_MS } from '@/lib/undoable';
import { ownerLabel } from '@/lib/booking-owner';

const UNDO_S = Math.max(1, Math.ceil(UNDO_MS / 1000));

const toneOf = (action) => {
  const tone = actionTone(action);
  return tone === 'danger' ? 'bad' : tone === 'hold' || isHoldStatus(action.status_id) ? 'hold' : 'ok';
};

export function BulkActionDialog({ bookings, pickedCount = bookings.length, lacking = 0, action, decideMany, onClose, onFinished }) {
  const client = useQueryClient();
  const toast = useToast();
  const { statusLabel } = useSession();
  const [comment, setComment] = useState('');
  const [commentProblem, setCommentProblem] = useState('');
  const [own, setOwn] = useState({});
  const [ownProblems, setOwnProblems] = useState({});
  const [selected, setSelected] = useState(() => bookings[0]?.serial_number ?? null);
  const [phase, setPhase] = useState('compose');
  const [ledger, setLedger] = useState(null);
  const [states, setStates] = useState({});
  const [waiting, setWaiting] = useState(null);
  const [failures, setFailures] = useState([]);
  const attempts = useRef(new Map());
  const movedTotal = useRef(0);

  const [countdown, setCountdown] = useState(null);
  useEffect(() => {
    if (countdown === null) return undefined;
    if (countdown === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCountdown(null);
      // eslint-disable-next-line react-hooks/immutability
      void run(bookings);
      return undefined;
    }
    const timer = setTimeout(() => setCountdown((left) => (left === null ? null : left - 1)), 1000);
    return () => clearTimeout(timer);
  }, [countdown]); // eslint-disable-line react-hooks/exhaustive-deps

  const tone = toneOf(action);
  const running = phase === 'running';
  const composing = phase === 'compose';
  const shown = ledger ?? bookings;
  const count = shown.length;
  const notWaiting = pickedCount - count - lacking;
  const picked = shown.find((booking) => booking.serial_number === selected) ?? shown[0];

  const ownComments = Object.fromEntries(Object.entries(own).filter(([, text]) => text.trim()));
  const hasOwn = (booking) => Object.hasOwn(ownComments, booking.serial_number);
  const needsComment = (booking) => Boolean(actionIn(booking, action)?.comment_required);
  const sharedTargets = bookings.filter((booking) => !hasOwn(booking));
  const sharedRequired = sharedTargets.some(needsComment);
  const sharedMax = commentMaxOf(sharedTargets, action);
  const oneTarget = new Set(shown.map((booking) => actionIn(booking, action)?.status_id)).size <= 1;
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
    const settle = decideMany ? decideMany(leavingSerials(moved, targets, action.status_id), tone === 'bad' ? 'bad' : 'ok') : invalidateWork(client);
    if (!failed.length) {
      const total = movedTotal.current;
      toast(total === 1 ? `${action.label}: הקריאה עודכנה.` : `${action.label}: ${total} קריאות עודכנו.`, 'ok');
      onClose();
      return;
    }
    await settle;
    setFailures(failed);
    setSelected(failed[0].booking.serial_number);
    setPhase('done');
  }

  function start() {
    const shared = sharedTargets.length ? commentError(comment, sharedRequired, sharedMax) : comment.trim() ? commentError(comment, false) : null;
    const ownFound = {};
    for (const booking of bookings) {
      if (!hasOwn(booking)) continue;
      const problem = commentError(ownComments[booking.serial_number], needsComment(booking), commentMaxOf([booking], action));
      if (problem) ownFound[booking.serial_number] = problem;
    }
    setCommentProblem(shared ?? '');
    setOwnProblems(ownFound);
    const firstBad = Object.keys(ownFound)[0];
    if (firstBad) setSelected(Number(firstBad));
    if (!shared && !firstBad) setCountdown(UNDO_S);
  }

  function retry() {
    void run(retryTargets(failures, bookings));
  }

  const fromGroups = [...shown.reduce((groups, booking) => groups.set(booking.status_label, (groups.get(booking.status_label) ?? 0) + 1), new Map())];
  const done = Object.values(states).filter((one) => one.state === 'ok').length;
  const settled = Object.values(states).filter((one) => one.state === 'ok' || one.state === 'fail').length;
  const pickedState = picked ? states[picked.serial_number] : null;
  const pickedName = picked ? ownerLabel(picked) || picked.serial_number : '';

  let main;
  let footer;
  if (composing) {
    main = (
      <>
        <Notice show={lacking > 0} tone="warn">
          {lackingText(lacking)}, {lacking === 1 ? 'והיא נשארת מסומנת' : 'והן נשארות מסומנות'}.
        </Notice>
        <Notice show={notWaiting > 0}>
            {notWaiting === 1 ? 'קריאה אחת מהנבחרות לא ממתינה לפעולה הזו ונשארת מסומנת' : `${notWaiting} מהנבחרות לא ממתינות לפעולה הזו ונשארות מסומנות`}, לפעולה אחרת.
          </Notice>
        <Notice show={Boolean(action.clearsFields)} tone="warn">בחלק מהקריאות יימחקו הפרטים שמילאו הגורמים המטפלים. המטפל נשאר.</Notice>
        {sharedTargets.length ? (
          <CommentField
            label={`${ownCount ? `הערה לשאר ${sharedTargets.length === 1 ? 'הקריאה' : `${sharedTargets.length} הקריאות`}` : 'הערה לכל הקריאות'}${sharedRequired ? ' (חובה)' : ' (רשות)'}`}
            rows={2}
            maxLength={sharedMax}
            value={comment}
            onChange={setComment}
            error={commentProblem}
            onError={setCommentProblem}
          />
        ) : (
          <p className="small muted" style={{ margin: 0 }}>לכל הקריאות נכתבה הערה משלה.</p>
        )}
        {picked ? (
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
              maxLength={commentMaxOf([picked], action)}
              value={own[picked.serial_number] ?? ''}
              onChange={(text) => setOwn((current) => ({ ...current, [picked.serial_number]: text }))}
              error={ownProblems[picked.serial_number] ?? ''}
              onError={(message) => setOwnProblems((current) => ({ ...current, [picked.serial_number]: message }))}
            />
          </div>
        ) : null}
      </>
    );
    footer = countdown !== null ? (
      <>
        <span className="bulk-countdown" role="status" aria-live="polite">
          {action.label} {count === 1 ? 'לקריאה אחת' : `ל-${count} קריאות`} תתחיל בעוד <b>{countdown}</b> שניות
        </span>
        <Button variant="primary" onClick={() => setCountdown(null)}>
          ביטול
        </Button>
      </>
    ) : (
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
          <div className="bulk-decision">
            <div className="bulk-from">
              {fromGroups.map(([label, n]) => (
                <span key={label}>
                  <b>{n}</b> {label}
                </span>
              ))}
            </div>
            <Icon name="right" className="bulk-arrow" />
            <div className="bulk-to">{oneTarget ? statusLabel(action.status_id) : 'הסטטוס שלפני הבקשה לביטול'}</div>
          </div>
          {main}
        </div>
      </div>
    </Modal>
  );
}

'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { fieldErrors, Notice } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { bookingsApi } from '@/lib/api/endpoints';
import { invalidateWork } from '@/lib/api/keys';
import { newKey } from '@/lib/id';
import { isHoldStatus } from '@/lib/booking-workflow';
import { actionTone, COMMENT_MAX, commentError } from '@/lib/labels';
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { retryTargets, runBulkMove } from './bulk';

/**
 * One move on several bookings (bulk.js): one comment for all, then each booking's move is sent on its own (3 at a time,
 * waiting out the server's rate limit), with progress; at the end the ones that failed are listed with the reason, to
 * try again. `bookings` is the picked bookings that offer this move, live (fresh versions after a reload), out of
 * `pickedCount` picked; `onFinished(serials)` gets the ones that moved, so the list can let go of them.
 */
export function BulkActionDialog({ bookings, pickedCount = bookings.length, action, decideMany, onClose, onFinished }) {
  const client = useQueryClient();
  const toast = useToast();
  const { statusLabel } = useSession();
  const formId = useId();
  const [comment, setComment] = useState('');
  const [commentProblem, setCommentProblem] = useState('');
  // compose -> running -> done (done again after a retry)
  const [phase, setPhase] = useState('compose');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [waiting, setWaiting] = useState(null);
  const [failures, setFailures] = useState([]);
  const [moved, setMoved] = useState(0);
  // one Idempotency-Key per booking and decision, kept for a retry the server may not have seen (as ActionDialog does)
  const attempts = useRef(new Map());

  // the selection shrinks as bookings move; the title keeps what was picked
  const [title] = useState(() => `${action.label}: ${bookings.length === 1 ? 'קריאה אחת' : `${bookings.length} קריאות`}`);
  const tone = actionTone(action);
  const running = phase === 'running';

  async function run(targets) {
    setPhase('running');
    setFailures([]);
    setProgress({ done: 0, total: targets.length });
    const { moved: ok, failures: failed } = await runBulkMove({
      targets,
      action,
      comment,
      attempts: attempts.current,
      send: bookingsApi.changeStatus,
      newKey,
      onSettled: () => setProgress((current) => ({ ...current, done: current.done + 1 })),
      onWaiting: setWaiting,
    });
    setMoved((count) => count + ok.length);
    onFinished(ok);
    // the moved rows turn green ✓ / red ✗ and slide out, as after a single decision (a hold only reloads, as there), then
    // one reload for the whole run (not one per booking)
    const settle = decideMany && !isHoldStatus(action.status_id)
      ? decideMany(ok, tone === 'danger' ? 'bad' : 'ok')
      : invalidateWork(client);
    if (!failed.length) {
      // all moved: the dialog closes at once, so the rows are seen leaving
      toast(ok.length === 1 ? 'הקריאה עודכנה.' : `${ok.length} קריאות עודכנו.`, 'ok');
      onClose();
      return;
    }
    // some failed: the summary waits for the reload, so a retry sends the fresh versions
    await settle;
    setFailures(failed);
    setPhase('done');
  }

  function start() {
    const problem = commentError(comment, action.comment_required);
    setCommentProblem(problem ?? '');
    if (!problem) void run(bookings);
  }

  function retry() {
    // the failed ones, as the list has them now (a 409 reloaded their version)
    void run(retryTargets(failures, bookings));
  }

  const { a11y, error: commentFieldError } = fieldErrors(formId, { comment: commentProblem });
  const count = bookings.length;

  let body;
  let footer;
  if (phase === 'compose') {
    body = (
      <>
        <p style={{ margin: 0 }}>
          {count === 1 ? 'קריאה אחת תעבור' : `${count} קריאות יעברו`} ל&quot;{statusLabel(action.status_id)}&quot;. כל קריאה מתעדכנת בנפרד, וקריאה שלא תתעדכן תוצג בסוף עם הסיבה.
        </p>
        {pickedCount > count ? (
          <Notice>
            הפעולה חלה על {count} מתוך {pickedCount} הקריאות שנבחרו. {pickedCount - count === 1 ? 'הקריאה האחרת לא מציעה אותה ונשארת מסומנת' : `${pickedCount - count} האחרות לא מציעות אותה ונשארות מסומנות`}, לפעולה אחרת.
          </Notice>
        ) : null}
        {action.clearsFields ? <Notice tone="warn">בחלק מהקריאות יימחקו הפרטים שמילאו הגורמים המטפלים. המטפל נשאר.</Notice> : null}
        <label className="field">
          <span>הערה לכל הקריאות{action.comment_required ? ' (חובה)' : ' (רשות)'}</span>
          <textarea
            className="input"
            value={comment}
            maxLength={COMMENT_MAX}
            placeholder={`אותיות בעברית ורווחים בלבד, עד ${COMMENT_MAX} תווים`}
            {...a11y('comment')}
            onChange={(event) => {
              // the same rule as a single decision (ActionDialog): only Hebrew letters and spaces get in
              const typed = event.target.value;
              const clean = typed.replace(/[^א-ת ]/gu, '');
              setComment(clean);
              setCommentProblem(clean === typed ? '' : 'ניתן להקליד אותיות בעברית ורווחים בלבד');
            }}
          />
        </label>
        {commentFieldError('comment')}
      </>
    );
    footer = (
      <>
        <Button variant={tone === 'danger' ? 'danger-solid' : 'primary'} disabled={!count} onClick={start}>
          {action.label} ({count})
        </Button>
        <Button onClick={onClose}>ביטול</Button>
      </>
    );
  } else if (running) {
    const percent = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
    body = (
      <div className="bulk-progress" role="status" aria-live="polite">
        <div className="bulk-bar" aria-hidden>
          <span style={{ width: `${percent}%` }} />
        </div>
        <span>
          {progress.done} מתוך {progress.total} הושלמו
          {waiting ? ` · השרת ביקש להמתין, ממשיך בעוד ${waiting} שניות…` : ''}
        </span>
      </div>
    );
    footer = <Button loading>מעדכן…</Button>;
  } else {
    body = (
      <>
        <Notice tone={moved ? 'warn' : 'bad'}>
          {moved ? `${moved} קריאות עודכנו. ` : ''}
          {failures.length === 1 ? 'קריאה אחת לא עודכנה:' : `${failures.length} קריאות לא עודכנו:`}
        </Notice>
        <ul className="bulk-failures">
          {failures.map(({ booking, message }) => (
            <li key={booking.serial_number}>
              <span className="serial">{booking.serial_number}</span> <span className="muted">{booking.owner_name}</span>
              <div className="small">{message}</div>
            </li>
          ))}
        </ul>
      </>
    );
    footer = (
      <>
        <Button variant="primary" onClick={retry}>
          ניסיון חוזר ({failures.length})
        </Button>
        <Button onClick={onClose}>סגירה</Button>
      </>
    );
  }

  return (
    <Modal title={title} onClose={running ? () => {} : onClose} busy={running} footer={footer}>
      {body}
    </Modal>
  );
}

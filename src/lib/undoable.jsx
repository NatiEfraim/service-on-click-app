'use client';

import { toast as toastify } from 'react-toastify';
import { isTutorialMode } from '@/lib/tutorialMode';

export const UNDO_MS = 2500;

// While an action still waits behind its toast, leaving the page (close, reload, sign out) would drop it unsent: the
// browser asks first. Staying lets the toast run out and the action go as usual.
let pending = 0;
const warnLeave = (event) => {
  event.preventDefault();
  event.returnValue = '';
};
function hold() {
  if (pending++ === 0) window.addEventListener('beforeunload', warnLeave);
}
function release() {
  if (--pending === 0) window.removeEventListener('beforeunload', warnLeave);
}

/** An action still waits behind its toast (a tutorial does not start then: the action must reach the real server). */
export const undoPending = () => pending > 0;

// Hold an action back for a few seconds behind a toast with an "undo" button. Nothing is sent until the time runs
// out (or the toast is closed by its ✕, which means "go ahead"); "undo" drops it and nothing reaches the server.
const tutorialPending = new Map();

/** A tutorial step was undone (back, exit): its actions still waiting behind a toast are dropped, silently. */
export function dropTutorialUndoables() {
  for (const [id, entry] of tutorialPending) {
    entry.dropped = true;
    toastify.dismiss(id);
  }
  tutorialPending.clear();
}

/** A tutorial moved on: its actions still waiting behind a toast happen now, not later under the next step. */
export function runTutorialUndoables() {
  const waiting = [...tutorialPending.values()];
  dropTutorialUndoables();
  for (const entry of waiting) entry.run();
}

export function scheduleUndoable({ message, run, delay = UNDO_MS }) {
  let undone = false;
  // an action from a tutorial runs only inside it, a real one only outside it
  const inTutorial = isTutorialMode();
  const entry = { dropped: false, run };
  hold();
  const id = toastify.info(
    ({ closeToast }) => (
      <div className="undo-toast">
        <span>{message}</span>
        <button
          type="button"
          className="undo-toast-btn"
          onClick={() => {
            undone = true;
            closeToast();
          }}
        >
          ביטול
        </button>
      </div>
    ),
    {
      autoClose: delay,
      closeOnClick: false,
      hideProgressBar: false,
      pauseOnHover: false,
      onClose: () => {
        release();
        tutorialPending.delete(id);
        if (entry.dropped) return;
        if (undone) toastify.info('הפעולה בוטלה. לא נשלח דבר.');
        else if (isTutorialMode() === inTutorial) run();
      },
    },
  );
  if (inTutorial) tutorialPending.set(id, entry);
}

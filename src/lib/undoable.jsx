'use client';

import { toast as toastify } from 'react-toastify';
import { isTutorialMode } from '@/lib/tutorialMode';

export const UNDO_MS = 2500;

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

export const undoPending = () => pending > 0;

const tutorialPending = new Map();

export function dropTutorialUndoables() {
  for (const [id, entry] of tutorialPending) {
    entry.dropped = true;
    toastify.dismiss(id);
  }
  tutorialPending.clear();
}

export function scheduleUndoable({ message, run, delay = UNDO_MS }) {
  let undone = false;
  const inTutorial = isTutorialMode();
  const entry = { dropped: false };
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

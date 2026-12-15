'use client';

import { toast as toastify } from 'react-toastify';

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

// Hold an action back for a few seconds behind a toast with an "undo" button. Nothing is sent until the time runs
// out (or the toast is closed by its ✕, which means "go ahead"); "undo" drops it and nothing reaches the server.
export function scheduleUndoable({ message, run, delay = UNDO_MS }) {
  let undone = false;
  hold();
  toastify.info(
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
        if (undone) toastify.info('הפעולה בוטלה. לא נשלח דבר.');
        else run();
      },
    },
  );
}

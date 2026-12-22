'use client';

import { toast as toastify } from 'react-toastify';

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

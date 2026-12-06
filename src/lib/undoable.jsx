'use client';

import { toast as toastify } from 'react-toastify';

export const UNDO_MS = 2500;

// Hold an action back for a few seconds behind a toast with an "undo" button. Nothing is sent until the time runs
// out (or the toast is closed by its ✕, which means "go ahead"); "undo" drops it and nothing reaches the server.
export function scheduleUndoable({ message, run, delay = UNDO_MS }) {
  let undone = false;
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
        if (undone) toastify.info('הפעולה בוטלה. לא נשלח דבר.');
        else run();
      },
    },
  );
}

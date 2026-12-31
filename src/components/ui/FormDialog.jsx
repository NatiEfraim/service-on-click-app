'use client';

import { useRef } from 'react';
import { useConfirm } from '@/providers/UiProvider';
import { Button } from './Button';
import { Modal } from './Modal';

export function FormDialog({
  title,
  onClose,
  busy = false,
  dirty = false,
  submitLabel = 'שמירה',
  submitVariant = 'primary',
  submitDisabled = false,
  onSubmit,
  formId,
  wide,
  initialFocus,
  readOnly = false,
  note = '',
  children,
}) {
  const confirm = useConfirm();
  const asking = useRef(false);

  async function requestClose() {
    if (busy || asking.current) return;
    if (!dirty) {
      onClose();
      return;
    }
    asking.current = true;
    const ok = await confirm({
      title: 'לסגור בלי לשמור?',
      body: 'השינויים שעשיתם בחלון הזה לא נשמרו ויאבדו.',
      confirmLabel: 'סגירה בלי שמירה',
      cancelLabel: 'המשך עריכה',
      tone: 'danger',
    });
    asking.current = false;
    if (ok) onClose();
  }

  return (
    <Modal
      title={title}
      onClose={requestClose}
      busy={busy}
      wide={wide}
      initialFocus={initialFocus}
      footer={
        readOnly ? (
          <Button onClick={requestClose}>סגירה</Button>
        ) : (
          <>
            <Button
              variant={submitVariant}
              loading={busy}
              disabled={submitDisabled}
              {...(formId ? { type: 'submit', form: formId } : { onClick: onSubmit })}
            >
              {submitLabel}
            </Button>
            <Button onClick={requestClose} disabled={busy}>
              ביטול
            </Button>
            {note ? <p className="modal-note" role="status">{note}</p> : null}
          </>
        )
      }
    >
      {children}
    </Modal>
  );
}

'use client';

import { useRef } from 'react';
import { useConfirm } from '@/providers/UiProvider';
import { Button } from './Button';
import { Modal } from './Modal';

/** Runs `then` right away, or after the user agrees to drop unsaved changes when `dirty`. Ignored while busy. */
export function useDiscardGuard({ dirty, busy = false }) {
  const confirm = useConfirm();
  const asking = useRef(false);
  return async (then) => {
    if (busy || asking.current) return;
    if (!dirty) {
      then();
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
    if (ok) then();
  };
}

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
  children,
}) {
  const guard = useDiscardGuard({ dirty, busy });
  const requestClose = () => guard(onClose);

  return (
    <Modal
      title={title}
      onClose={requestClose}
      busy={busy}
      wide={wide}
      initialFocus={initialFocus}
      footer={
        readOnly ? (
          <Button data-tour="dialog-cancel" onClick={requestClose}>
            סגירה
          </Button>
        ) : (
          <>
            <Button
              data-tour="dialog-submit"
              variant={submitVariant}
              loading={busy}
              disabled={submitDisabled}
              {...(formId ? { type: 'submit', form: formId } : { onClick: onSubmit })}
            >
              {submitLabel}
            </Button>
            <Button data-tour="dialog-cancel" onClick={requestClose} disabled={busy}>
              ביטול
            </Button>
          </>
        )
      }
    >
      {children}
    </Modal>
  );
}

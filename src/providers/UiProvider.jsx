'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { cssTransition, toast as toastify, ToastContainer } from 'react-toastify';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TooltipHost } from '@/components/ui/Tooltip';

const RiseFade = cssTransition({ enter: 'toast-rise-in', exit: 'toast-fade-out', collapseDuration: 180 });

const toast = (message, kind = '') => {
  if (kind === 'ok') toastify.success(message);
  else if (kind === 'bad') toastify.error(message);
  else toastify.info(message);
};

const ToastContext = createContext(() => {});
const ConfirmContext = createContext(() => Promise.resolve(false));

export function UiProvider({ children }) {
  const [pending, setPending] = useState(null);
  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setPending({ options, resolve });
      }),
    [],
  );

  const answer = (value) => {
    pending?.resolve(value);
    setPending(null);
  };

  return (
    <ToastContext.Provider value={toast}>
      <ConfirmContext.Provider value={confirm}>
        {children}
        <TooltipHost />
        <ToastContainer position="bottom-left" autoClose={2500} rtl stacked pauseOnFocusLoss={false} transition={RiseFade} />
        {pending ? (
          <Modal
            title={pending.options.title}
            onClose={() => answer(false)}
            footer={
              <>
                <Button data-tour="confirm-ok" variant={pending.options.tone === 'danger' ? 'danger-solid' : 'primary'} onClick={() => answer(true)}>
                  {pending.options.confirmLabel ?? 'אישור'}
                </Button>
                <Button data-tour="confirm-cancel" onClick={() => answer(false)}>{pending.options.cancelLabel ?? 'ביטול'}</Button>
              </>
            }
          >
            {typeof pending.options.body === 'string' ? <p style={{ margin: 0 }}>{pending.options.body}</p> : pending.options.body}
          </Modal>
        ) : null}
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
export const useConfirm = () => useContext(ConfirmContext);

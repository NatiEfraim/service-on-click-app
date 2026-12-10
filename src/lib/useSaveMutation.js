'use client';

import { useMutation } from '@tanstack/react-query';
import { toApiError } from '@/lib/api/client';
import { useToast } from '@/providers/UiProvider';

export async function handleWriteError(error, toast, reload) {
  const apiError = toApiError(error);
  if (apiError.stale || apiError.denied) {
    toast(apiError.message, 'bad');
    await reload?.();
    return null;
  }
  return apiError;
}

// inlineErrors: every failure (stale / denied included) goes to onFailed instead of a toast; a stale one still reloads,
// and onSaved runs before the reload (so an inline error clears at once).
// failText: the message for an unknown (non-API) error.
export function useSaveMutation({ mutationFn, success, reload, onSaved, onFailed, onHandled, inlineErrors = false, failText }) {
  const toast = useToast();
  return useMutation({
    mutationFn,
    onSuccess: async (result, variables) => {
      const message = typeof success === 'function' ? success(result, variables) : success;
      if (message) toast(message, 'ok');
      // inline-error screens clear their notice right away, not after the reload.
      if (inlineErrors) onSaved?.(result, variables);
      await reload?.();
      if (!inlineErrors) onSaved?.(result, variables);
    },
    onError: async (error, variables) => {
      if (inlineErrors) {
        const apiError = toApiError(error, failText);
        onFailed?.(apiError, variables);
        if (apiError.stale) await reload?.();
        return;
      }
      const shown = await handleWriteError(error, toast, reload);
      if (!shown) {
        onHandled?.();
        return;
      }
      if (onFailed) onFailed(shown, variables);
      else toast(shown.message, 'bad');
    },
  });
}

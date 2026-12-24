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

export function useSaveMutation({ mutationFn, success, reload, onSaved, onFailed, onHandled, inlineErrors = false, failText }) {
  const toast = useToast();
  return useMutation({
    mutationFn,
    onSuccess: async (result, variables) => {
      const message = typeof success === 'function' ? success(result, variables) : success;
      if (message) toast(message, 'ok');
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

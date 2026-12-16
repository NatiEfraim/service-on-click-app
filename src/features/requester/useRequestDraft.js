'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { keys } from '@/lib/api/keys';
import { useToast } from '@/providers/UiProvider';
import { clearDraft, readDraft, saveDraft } from './requestDraft';

/**
 * The open request form's draft: what was filled in before a refresh or leaving (`draft`, read once), `save` to keep it
 * current and `discard` once it was sent or cancelled. With `skip` ("order again") nothing is restored.
 */
export function useRequestDraft(typeId, skip) {
  const client = useQueryClient();
  const [owner] = useState(() => {
    const me = client.getQueryData(keys.me);
    return String(me?.uuid ?? me?.id ?? me?.personal_number ?? '');
  });
  const [draft] = useState(() => (skip ? null : readDraft(typeId, owner)));
  const discarded = useRef(false);

  // a short toast, once, when the form opens with a restored draft
  const toast = useToast();
  const announced = useRef(false);
  useEffect(() => {
    if (!draft || announced.current) return;
    announced.current = true;
    toast(draft.hadFiles ? 'הטיוטה שוחזרה. יש לצרף את הקבצים שוב.' : 'הטיוטה שוחזרה', 'ok');
  }, [draft, toast]);

  const save = useCallback(
    (state) => {
      if (!discarded.current) saveDraft(typeId, { owner, ...state });
    },
    [typeId, owner],
  );
  const discard = useCallback(() => {
    discarded.current = true;
    clearDraft(typeId);
  }, [typeId]);

  return { draft, save, discard };
}

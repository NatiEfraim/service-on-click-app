'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { keys } from '@/lib/api/keys';
import { useToast } from '@/providers/UiProvider';
import { clearDraft, readDraft, saveDraft } from './requestDraft';

export function useRequestDraft(typeId, skip) {
  const client = useQueryClient();
  const [owner] = useState(() => {
    const me = client.getQueryData(keys.me);
    return String(me?.uuid ?? me?.id ?? me?.personal_number ?? '');
  });
  const [draft] = useState(() => (skip ? null : readDraft(typeId, owner)));
  const discarded = useRef(false);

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

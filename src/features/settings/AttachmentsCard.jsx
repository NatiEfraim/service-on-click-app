'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { Switch } from '@/components/ui/Switch';
import { MAX_FILES } from '@/features/requester/requesterData';
import { REQUESTER_KEY } from '@/features/requester/useRequester';
import { selectsApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { attachmentsSetting } from './attachments';
import { reloadSettings } from './useSettings';

export function AttachmentsCard({ isSuper, unitId, bookingTypeId, settings }) {
  const client = useQueryClient();
  const attachments = attachmentsSetting(settings);

  const reload = useCallback(
    () =>
      Promise.all([
        reloadSettings(client, unitId, bookingTypeId, { everyUnit: true }),
        client.invalidateQueries({ queryKey: [...REQUESTER_KEY, 'form', bookingTypeId] }),
      ]),
    [client, unitId, bookingTypeId],
  );

  const save = useSaveMutation({
    mutationFn: (value) => selectsApi.saveAttachmentsRequired(isSuper, bookingTypeId, value),
    success: (result, value) => result?.message || (value ? 'צירוף קובץ הוגדר כחובה.' : 'צירוף קובץ אינו חובה עוד.'),
    reload,
  });

  if (!attachments) return null;

  const hint = !attachments.allowed
    ? 'בתחום הזה לא ניתן לצרף קבצים לקריאה, ולכן אי אפשר לדרוש צירוף.'
    : attachments.canEdit
      ? 'כשהצירוף חובה, אי אפשר לשלוח את הטופס באתר בלי לצרף לפחות קובץ אחד. ההגדרה חלה על התחום בכל היחידות.'
      : 'ההגדרה משותפת לכל היחידות, ושמורה למנהל התחום ביחידה שלו.';

  return (
    <div className="ch-doc st-attach">
      <b>קבצים מצורפים</b>
      <span className="small muted">
        {attachments.allowed
          ? `תיבת הצירוף שבסוף הטופס: תמונות או PDF, עד ${MAX_FILES} קבצים, עד 10MB כל אחד.`
          : 'הטופס הזה נשלח בלי צרופות.'}
      </span>
      {attachments.note.length ? (
        <ul className="small muted ch-doc-note">
          {attachments.note.map((line) => <li key={line}>{line}</li>)}
        </ul>
      ) : null}
      <Switch
        status
        checked={attachments.required}
        disabled={!attachments.canEdit || save.isPending}
        onChange={(value) => save.mutate(value)}
        hint={hint}
      >
        צירוף קובץ חובה
      </Switch>
    </div>
  );
}

'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AnimatedText } from '@/components/ui/AnimatedText';
import { StatusChip } from '@/components/ui/Chips';
import { FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { Icon } from '@/components/ui/Icon';
import { ApiError } from '@/lib/api/client';
import { syncApi } from '@/lib/api/endpoints';
import { invalidateWork } from '@/lib/api/keys';
import { notifyBookingDecision } from '@/lib/booking-decisions';
import { useToast } from '@/providers/UiProvider';
import { DeviceArt } from './DeviceArt';

/** The action button's text for each choice; the button keeps the widest one's width so the footer never shifts. */
const SUBMIT_LABELS = { none: 'הכרעה', keep_internal: 'להשאיר את המצב באתר', accept_external: 'לעבור למצב באפליקציה' };
const SUBMIT_RESERVE = Object.values(SUBMIT_LABELS);

/** The requester's own cancellation in the app: it always stands, so the site's status cannot be kept over it. */
const CANCELED_BY_USER = 6;

/** One side of the conflict: where the status was set, the status itself, and what choosing it does. A custom tile, so a raw button. */
function Side({ icon, where, statusId, label, bookingTypeId, outcome, selected, disabled, note, onPick }) {
  return (
    <button
      type="button"
      className="conflict-side"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onPick}
    >
      <span className="conflict-side-check" aria-hidden="true">
        <Icon name="check" />
      </span>
      <span className="conflict-side-where">
        <span className="conflict-side-icon">
          <DeviceArt kind={icon === 'monitor' ? 'pc' : 'phone'} size={40} hoverHost=".conflict-side" active={selected} />
        </span>
        {where}
      </span>
      <span className="conflict-side-status">
        <StatusChip statusId={statusId} label={label} bookingTypeId={bookingTypeId} />
      </span>
      <span className="conflict-side-outcome">{note ?? outcome}</span>
    </button>
  );
}

/**
 * Super admin settles a sync conflict: the site's status and the app's status side by side, one is picked
 * (`keep_internal` or `accept_external`) and a reason goes to the audit log.
 */
export function ResolveConflictDialog({ booking, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const [resolution, setResolution] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const conflict = booking.sync.open_conflict;
  const extStatusId = booking.sync.ext_status_id;
  const extLabel = booking.sync.ext_status_label ?? 'לא ידוע';
  const siteLocked = extStatusId === CANCELED_BY_USER;

  const mutation = useMutation({
    mutationFn: () => syncApi.resolveConflict(conflict.id, { resolution, reason: reason.trim() }),
    onSuccess: async () => {
      toast('ההכרעה נשמרה ונרשמה בהיסטוריית השינויים.', 'ok');
      // either way the conflict is settled, so a list shown behind slides the row out green (as an approval does) and reloads
      const animated = notifyBookingDecision(booking.serial_number, 'ok');
      onClose();
      if (!animated) await invalidateWork(client);
    },
    onError: async (e) => {
      const apiError = e instanceof ApiError ? e : new ApiError(0, 'ההכרעה נכשלה.');
      if (apiError.stale) {
        toast(apiError.message, 'bad');
        await invalidateWork(client);
        onClose();
        return;
      }
      setError(apiError.message);
    },
  });

  if (!conflict) return null;

  function pick(next) {
    setResolution(next);
    setError('');
  }

  function submit() {
    if (!resolution) {
      setError('יש לבחור איזה מצב נשאר.');
      return;
    }
    if (!reason.trim()) {
      setError('יש לכתוב נימוק.');
      return;
    }
    setError('');
    mutation.mutate();
  }

  const submitLabel = SUBMIT_LABELS[resolution ?? 'none'];

  return (
    <FormDialog
      wide
      dirty={resolution !== null || reason.trim() !== ''}
      title="הכרעה בין האתר לאפליקציה"
      onClose={onClose}
      busy={mutation.isPending}
      submitLabel={<AnimatedText reserve={SUBMIT_RESERVE}>{submitLabel}</AnimatedText>}
      onSubmit={submit}
    >
      <p className="conflict-lead">
        הסטטוס של הקריאה שונה גם כאן וגם באפליקציה, לפני שהשינוי שנעשה כאן הגיע אליה. יש לבחור איזה מצב נשאר.
      </p>

      <div className="conflict-sides">
        <Side
          icon="monitor"
          where="באתר"
          statusId={booking.status_id}
          label={booking.status_label}
          bookingTypeId={booking.booking_type_id}
          outcome="ההחלטה שהתקבלה כאן נשארת ותישלח לאפליקציה."
          note={siteLocked ? 'המבקש ביטל את הקריאה בעצמו, ולכן אי אפשר להשאיר את המצב באתר.' : undefined}
          selected={resolution === 'keep_internal'}
          disabled={siteLocked}
          onPick={() => pick('keep_internal')}
        />
        <span className="conflict-vs" aria-hidden="true">
          <Icon name="sync" />
        </span>
        <Side
          icon="phone"
          where="באפליקציה"
          statusId={extStatusId}
          label={extLabel}
          bookingTypeId={booking.booking_type_id}
          outcome="הקריאה עוברת למצב שבאפליקציה, וההחלטה שהתקבלה כאן מתבטלת."
          selected={resolution === 'accept_external'}
          onPick={() => pick('accept_external')}
        />
      </div>

      <Field label="נימוק (חובה)">
        <input className="input" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <FormError>{error}</FormError>
    </FormDialog>
  );
}

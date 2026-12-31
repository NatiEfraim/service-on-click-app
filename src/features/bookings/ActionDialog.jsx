'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { FieldsGrid } from '@/components/booking/FieldsGrid';
import { ErrorNotice, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { FormDialog } from '@/components/ui/FormDialog';
import { toApiError } from '@/lib/api/client';
import { bookingsApi } from '@/lib/api/endpoints';
import { invalidateWork, keys } from '@/lib/api/keys';

import { newKey } from '@/lib/id';
import { notifyBookingDecision } from '@/lib/booking-decisions';
import { holdMoveNote, isHoldStatus } from '@/lib/booking-workflow';
import { actionTone, COMMENT_MAX, commentError } from '@/lib/labels';
import { dialogHint, isClosing, lacksSupplierDetails, SUPPLIER_DETAILS, supplierFields } from '@/lib/supplier-details';
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { useFieldsDraft } from '@/lib/useFieldsDraft';
import { handleWriteError } from '@/lib/useSaveMutation';
import { scheduleUndoable } from '@/lib/undoable';
import { CommentField } from './CommentField';
import { splitFieldErrors } from './FieldsPanel';
import { handlerField, sortedHandlerFields } from './HandlerFieldsPanel';

export function ActionDialog({ booking, action, onClose, onDone, onDecided }) {
  const client = useQueryClient();
  const toast = useToast();
  const { statusLabel } = useSession();
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const attempt = useRef({ key: newKey(), fingerprint: '' });
  const deferred = useRef(false);
  const hold = isHoldStatus(action.status_id, booking.booking_type_id);

  const requiredIds = (action.required_fields ?? []).map(Number);
  const clearedIds = (action.clears_fields ?? []).map(Number);
  const needsFields = requiredIds.length > 0;
  const fillsDetails = Boolean(action.fills_supplier_details);
  const detail = useQuery({
    queryKey: keys.bookingDetail(booking.uuid ?? String(booking.serial_number)),
    queryFn: ({ signal }) => bookingsApi.get(booking.uuid ?? booking.serial_number, signal),
    enabled: ((needsFields || clearedIds.length > 0) && !Array.isArray(booking.handler_fields)) || (fillsDetails && !booking.supplier_details),
    staleTime: 5_000,
  });
  const allHandlerFields = sortedHandlerFields(Array.isArray(booking.handler_fields) ? booking.handler_fields : detail.data?.handler_fields);
  const handlerFields = allHandlerFields.filter((field) => requiredIds.includes(Number(field.form_field_id)));
  const clearedNames = allHandlerFields.filter((field) => clearedIds.includes(Number(field.form_field_id))).map((field) => field.field_display_name);
  const waitingForFields = needsFields && handlerFields.length === 0 && detail.isPending;
  const details = fillsDetails ? booking.supplier_details ?? detail.data?.supplier_details : null;
  const fields = needsFields
    ? handlerFields.map((field) => handlerField(field, { editable: true, required: true }))
    : supplierFields(details, { editable: true, musts: isClosing(action) });
  const draft = useFieldsDraft(fields);
  const sendsDetails = fillsDetails && Object.keys(draft.changes).length > 0;

  const mutation = useMutation({
    mutationFn: async () => {
      const text = comment.trim();
      const body = { status_id: action.status_id, version: booking.version, comment: text || null };
      if (needsFields) body.values = Object.fromEntries(fields.map((field) => [String(field.key), draft.textOf(field)]));
      if (sendsDetails) body.supplier_details = draft.changes;
      const fingerprint = JSON.stringify(body);
      if (attempt.current.fingerprint !== fingerprint) attempt.current = { key: newKey(), fingerprint };
      return bookingsApi.changeStatus(booking.uuid ?? booking.serial_number, body, attempt.current.key);
    },
    onSuccess: async (result) => {
      toast(result.message || 'הקריאה עודכנה.', 'ok');
      if (hold) {
        if (!deferred.current) onDone?.({ hold: true });
        onClose();
        await invalidateWork(client);
        return;
      }
      if (onDecided) {
        onDecided(actionTone(action) === 'danger' ? 'bad' : 'ok');
        if (!deferred.current) onDone?.({ hold: false });
        onClose();
        return;
      }
      const animated = notifyBookingDecision(booking.serial_number, actionTone(action) === 'danger' ? 'bad' : 'ok');
      if (!deferred.current) onDone?.({ hold: false });
      onClose();
      if (!animated) await invalidateWork(client);
    },
    onError: async (e) => {
      const apiError = toApiError(e, 'הפעולה נכשלה.');
      if (!apiError.offline && apiError.status < 500) attempt.current = { key: newKey(), fingerprint: '' };

      const shown = await handleWriteError(apiError, toast, async () => {
        await invalidateWork(client);
        onClose();
      });
      if (!shown) return;
      const { byField, message } = splitFieldErrors(shown);
      if (deferred.current) {
        toast(`${action.label} - קריאה ${booking.serial_number}: ${message || Object.values(byField).join(', ') || 'הפעולה נכשלה.'}`, 'bad');
        return;
      }
      draft.setErrors(byField);
      setError(message);
    },
  });

  const nextLabel = statusLabel(action.status_id);
  const tone = actionTone(action);
  const commentMax = action.comment_max_length ?? COMMENT_MAX;

  function submit() {
    const problem = commentError(comment, action.comment_required, commentMax);
    setFieldError(problem ?? '');
    const valid = draft.isValid();
    if (problem || !valid) return;
    setError('');
    if (!needsFields && !sendsDetails) {
      deferred.current = true;
      onDone?.({ hold });
      onClose();
      scheduleUndoable({ message: `${action.label} · קריאה ${booking.serial_number}`, run: () => mutation.mutate() });
      return;
    }
    mutation.mutate();
  }

  return (
    <FormDialog
      dirty={comment.trim() !== '' || draft.touched}
      title={action.label}
      onClose={onClose}
      busy={mutation.isPending}
      submitLabel={action.label}
      submitVariant={tone === 'danger' ? 'danger-solid' : 'primary'}
      submitDisabled={waitingForFields || (lacksSupplierDetails(action) && !details)}
      onSubmit={submit}
    >
      <p style={{ margin: 0 }}>
        קריאה <span className="serial">{booking.serial_number}</span> ({booking.booking_type_label}) תעבור מ&quot;{booking.status_label}&quot; ל&quot;{nextLabel}&quot;.
      </p>
      {hold ? <p className="small muted">{holdMoveNote(booking)}</p> : null}
      {clearedIds.length ? (
        <Notice tone="warn">
          {clearedNames.length ? `הפרטים שמילאו הגורמים המטפלים יימחקו: ${clearedNames.join(', ')}.` : 'פרטי התחקיר (מקום, תאריך ושעה) יימחקו.'} המטפל נשאר.
        </Notice>
      ) : null}
      {needsFields ? waitingForFields ? <Loading rows={2} /> : <FieldsGrid fields={fields} draft={draft} idPrefix="act" /> : null}
      {fillsDetails ? (
        <div className="dialog-details">
          <div className="dialog-details-head">
            <b>{SUPPLIER_DETAILS}</b>
            {details ? <span className="small muted">{dialogHint(details, action)}</span> : null}
          </div>
          {details ? (
            <FieldsGrid fields={fields} draft={draft} idPrefix="act" />
          ) : detail.isError ? (
            <ErrorNotice error={detail.error} title="לא ניתן לטעון את הפרטים." onRetry={() => void detail.refetch()} />
          ) : (
            <Loading rows={2} />
          )}
        </div>
      ) : null}
      <CommentField
        label={`הערה${action.comment_required ? ' (חובה)' : ' (רשות)'}`}
        rows={2}
        maxLength={commentMax}
        value={comment}
        onChange={setComment}
        error={fieldError}
        onError={setFieldError}
      />
      <FormError>{error}</FormError>
    </FormDialog>
  );
}

'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { useId, useState } from 'react';
import { ErrorNotice, fieldErrors, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';
import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useToast } from '@/providers/UiProvider';
import { phoneError } from './newUser';
import { PhoneField } from './PhoneField';
import { RankField } from './RankField';
import { invalidatePeople, usePerson } from './queries';

/**
 * Everything the new-user form shows, locked; only the phone, and the rank while Vatican gives none, can change. For a
 * person nobody changes from here (a super admin: can_manage false) those two are locked as well.
 */
export function UserDetailsDialog({ target, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const formId = useId();
  const person = usePerson(target);
  const user = person.data;
  const seenOnly = user?.can_manage === false;
  const rankEditable = Boolean(user) && !user.is_rank_from_vatican && !seenOnly;

  // null = untouched: the field shows what the server has.
  const [editedPhone, setPhone] = useState(null);
  const [editedRank, setRankId] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const phone = editedPhone ?? user?.phone ?? '';
  const rankId = editedRank ?? user?.rank_id ?? '';
  const phoneChanged = Boolean(user) && phone !== (user.phone ?? '');
  const rankChanged = rankEditable && String(rankId) !== String(user.rank_id ?? '');

  const mutation = useMutation({
    mutationFn: (body) => peopleApi.setDetails(user.uuid, body),
    onSuccess: async (result) => {
      toast(result.message || 'פרטי המשתמש עודכנו.', 'ok');
      onClose();
      await invalidatePeople(client);
    },
    onError: (e) => {
      const apiError = toApiError(e, 'עדכון פרטי המשתמש נכשל.');
      const fromServer = {};
      if (apiError.fieldErrors.phone?.[0]) fromServer.phone = apiError.fieldErrors.phone[0];
      if (apiError.fieldErrors.rank_id?.[0]) fromServer.rankId = apiError.fieldErrors.rank_id[0];
      setErrors(fromServer);
      setFormError(Object.keys(fromServer).length ? '' : apiError.message);
    },
  });

  function submit(event) {
    event.preventDefault();
    if (!user || seenOnly || person.isError || person.isPending || mutation.isPending) return;
    const badPhone = phoneError(phone);
    setErrors(badPhone ? { phone: badPhone } : {});
    setFormError('');
    if (badPhone) return;
    if (!phoneChanged && !rankChanged) {
      onClose();
      return;
    }
    const body = {};
    if (phoneChanged) body.phone = phone || null;
    if (rankChanged) body.rank_id = rankId === '' ? null : Number(rankId);
    mutation.mutate(body);
  }

  const { a11y, error: fieldError } = fieldErrors(formId, errors);

  return (
    <FormDialog
      title={`פרטי משתמש: ${target.name ?? target.personalNumber ?? ''}`}
      onClose={onClose}
      dirty={phoneChanged || rankChanged}
      busy={mutation.isPending}
      submitLabel="שמירה"
      submitDisabled={!user || seenOnly || person.isError || person.isPending}
      formId={formId}
    >
      {person.isPending ? (
        <Loading rows={5} />
      ) : person.isError ? (
        <ErrorNotice error={person.error} onRetry={() => void person.refetch()} title="לא ניתן לטעון את פרטי המשתמש." />
      ) : !user ? (
        <Notice tone="warn">המשתמש לא נמצא.</Notice>
      ) : (
        <form id={formId} onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
          {awaitsExport(user.is_exported_role) ? <div><PendingExportTag /></div> : null}
          {seenOnly ? <Notice tone="info">מנהל מערכת מוצג לצפייה בלבד: לא ניתן לעדכן את הפרטים, התפקידים וההרשאות שלו.</Notice> : null}
          <div className="cols2">
            <Field label="מספר אישי">
              <input className="input" value={user.personal_number ?? ''} disabled dir="rtl" />
            </Field>
            <Field label="תעודת זהות">
              <input className="input" value={user.personal_id ?? ''} disabled dir="ltr" />
            </Field>
          </div>

          <Field label="שם מלא">
            <input className="input" value={user.name ?? ''} disabled />
          </Field>

          <div className="cols2">
            <PhoneField
              value={phone}
              disabled={seenOnly || mutation.isPending}
              onChange={(digits) => {
                setPhone(digits);
                setErrors((current) => ({ ...current, phone: undefined }));
              }}
              a11y={a11y('phone')}
              error={fieldError('phone')}
            />
            {seenOnly ? (
              <Field label="דרגה">
                <input className="input" value={user.rank_name ?? 'ללא דרגה'} disabled />
              </Field>
            ) : (
              <RankField
                vaticanRank={rankEditable ? null : user.rank_name ?? ''}
                value={rankId}
                disabled={mutation.isPending}
                onChange={(value) => {
                  setRankId(value);
                  setErrors((current) => ({ ...current, rankId: undefined }));
                }}
                a11y={a11y('rankId')}
                error={fieldError('rankId')}
              />
            )}
          </div>

          <div className="cols2">
            <Field label="יחידה">
              <input className="input" value={user.unit_name ?? ''} disabled />
            </Field>
            {SHOW_DEPARTMENTS ? (
              <Field label="מחלקה">
                <input className="input" value={user.department_name ?? 'ללא מחלקה'} disabled />
              </Field>
            ) : null}
          </div>

          <FormError>{formError}</FormError>
        </form>
      )}
    </FormDialog>
  );
}

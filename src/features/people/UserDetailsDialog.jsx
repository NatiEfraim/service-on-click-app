'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { useId, useState } from 'react';
import { ErrorNotice, fieldErrors, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { Select } from '@/components/ui/Select';
import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';
import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { phoneError } from './newUser';
import { PhoneField } from './PhoneField';
import { RankField } from './RankField';
import { invalidatePeople, usePerson } from './queries';

/**
 * Everything the new-user form shows, locked; only the phone, and the rank while Vatican gives none, can change. A super
 * admin (can_manage false: their roles and permissions are to be seen only) is shown to the super admin alone, who changes
 * their details here, their unit and department too, since their permissions dialog stays closed (2026-12-22).
 */
export function UserDetailsDialog({ target, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const formId = useId();
  const person = usePerson(target);
  const user = person.data;
  const { catalog } = useSession();
  const superAdmin = user?.can_manage === false;
  const rankEditable = Boolean(user) && !user.is_rank_from_vatican;

  // null = untouched: the field shows what the server has.
  const [editedPhone, setPhone] = useState(null);
  const [editedRank, setRankId] = useState(null);
  const [editedUnit, setUnitId] = useState(null);
  const [editedDepartment, setDepartmentId] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const phone = editedPhone ?? user?.phone ?? '';
  const rankId = editedRank ?? user?.rank_id ?? '';
  const phoneChanged = Boolean(user) && phone !== (user.phone ?? '');
  const rankChanged = rankEditable && String(rankId) !== String(user.rank_id ?? '');
  const savedUnit = user?.unit_id == null ? '' : String(user.unit_id);
  const savedDepartment = user?.department_id == null ? '' : String(user.department_id);
  const unitId = editedUnit ?? savedUnit;
  const departmentId = editedDepartment ?? savedDepartment;
  const unitChanged = superAdmin && unitId !== '' && unitId !== savedUnit;
  const departmentChanged = superAdmin && departmentId !== savedDepartment;
  const departments = (catalog?.departments ?? []).filter((department) => String(department.unit_id) === unitId);

  const mutation = useMutation({
    mutationFn: async ({ details, unit, department }) => {
      if (details) await peopleApi.setDetails(user.uuid, details);
      if (unit) await peopleApi.setUnit(user.uuid, unit.unitId, unit.departmentId);
      else if (department !== undefined) await peopleApi.setDepartment(user.uuid, department);
    },
    onSuccess: async () => {
      toast('פרטי המשתמש עודכנו.', 'ok');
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
    if (!user || person.isError || person.isPending || mutation.isPending) return;
    const badPhone = phoneError(phone);
    setErrors(badPhone ? { phone: badPhone } : {});
    setFormError('');
    if (badPhone) return;
    if (!phoneChanged && !rankChanged && !unitChanged && !departmentChanged) {
      onClose();
      return;
    }
    const details = {};
    if (phoneChanged) details.phone = phone || null;
    if (rankChanged) details.rank_id = rankId === '' ? null : Number(rankId);
    const departmentValue = departmentId === '' ? null : Number(departmentId);
    mutation.mutate({
      details: phoneChanged || rankChanged ? details : null,
      unit: unitChanged ? { unitId: Number(unitId), departmentId: departmentValue } : null,
      department: !unitChanged && departmentChanged ? departmentValue : undefined,
    });
  }

  const { a11y, error: fieldError } = fieldErrors(formId, errors);

  return (
    <FormDialog
      title={`פרטי משתמש: ${target.name ?? target.personalNumber ?? ''}`}
      onClose={onClose}
      dirty={phoneChanged || rankChanged || unitChanged || departmentChanged}
      busy={mutation.isPending}
      submitLabel="שמירה"
      submitDisabled={!user || person.isError || person.isPending}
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
          {superAdmin ? <Notice tone="info">מנהל מערכת: ניתן לעדכן את הפרטים, היחידה והמחלקה שלו. התפקידים וההרשאות שלו לצפייה בלבד.</Notice> : null}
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
              disabled={mutation.isPending}
              onChange={(digits) => {
                setPhone(digits);
                setErrors((current) => ({ ...current, phone: undefined }));
              }}
              a11y={a11y('phone')}
              error={fieldError('phone')}
            />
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
          </div>

          {superAdmin ? (
            <div className="cols2">
              <Field label="יחידה">
                <Select
                  className="input"
                  options={catalog?.units ?? []}
                  value={unitId}
                  disabled={mutation.isPending}
                  onChange={(event) => {
                    setUnitId(event.target.value);
                    setDepartmentId('');
                  }}
                />
              </Field>
              {SHOW_DEPARTMENTS ? (
                <Field label="מחלקה">
                  <Select
                    className="input"
                    options={departments}
                    all="ללא מחלקה"
                    value={departmentId}
                    disabled={mutation.isPending}
                    onChange={(event) => setDepartmentId(event.target.value)}
                  />
                </Field>
              ) : null}
            </div>
          ) : (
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
          )}

          <FormError>{formError}</FormError>
        </form>
      )}
    </FormDialog>
  );
}

'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { useId, useMemo, useState } from 'react';
import { ErrorNotice, fieldErrors, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { Select } from '@/components/ui/Select';
import { useOrgUnits } from '@/features/org/useOrgUnits';
import { useVaticanUnits } from '@/features/org/VaticanUnitSelect';
import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';
import { invalidateWork } from '@/lib/api/keys';
import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useFormErrors } from '@/lib/useFormErrors';
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { phoneError } from './newUser';
import { INACTIVE_DETAILS } from './people';
import { DEPARTMENT_REQUIRED } from './permissions';
import { DETAILS_VIEW_ONLY, ownUnitDepartments, PHONE_LOCKED_HINT } from './userDepartment';
import { PhoneField } from './PhoneField';
import { RankField } from './RankField';
import { UnitSelect } from './UnitSelect';
import { invalidatePeople, usePerson } from './queries';
import { detailsSaved, READY_UNITS_HINT, UNIT_CHANGE_CANCELS, UNIT_FROM_VATICAN_HINT, unitChoices } from './unitChoices';

export function UserDetailsDialog({ target, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const formId = useId();
  const person = usePerson(target);
  const user = person.data;
  const { me, catalog } = useSession();
  const inactive = user?.is_deleted === true;
  const canEdit = Boolean(me?.is_super_admin) && !inactive;
  const superAdmin = user?.can_manage === false && !inactive;
  const rankEditable = Boolean(user) && !user.is_rank_from_vatican;
  const phoneLocked = Boolean(user) && String(user.phone ?? '').trim() !== '';
  const unitFromVatican = Boolean(user?.is_unit_from_vatican);
  const unitEditable = canEdit && Boolean(user) && !unitFromVatican;
  const org = useOrgUnits(unitEditable);
  const vaticanUnits = useVaticanUnits(unitEditable);
  const presentUnit = user?.unit_id ?? null;
  const units = useMemo(
    () => unitChoices(org.data ?? (presentUnit === null ? [] : [{ id: presentUnit, name: user?.unit_name ?? '' }]), vaticanUnits.data, presentUnit),
    [org.data, vaticanUnits.data, presentUnit, user?.unit_name],
  );

  const [editedPhone, setPhone] = useState(null);
  const [editedRank, setRankId] = useState(null);
  const [editedUnit, setUnitId] = useState(null);
  const [editedDepartment, setDepartmentId] = useState(null);
  const { errors, setErrors, clearErrors } = useFormErrors();
  const [formError, setFormError] = useState('');

  const phone = editedPhone ?? user?.phone ?? '';
  const rankId = editedRank ?? user?.rank_id ?? '';
  const phoneChanged = canEdit && Boolean(user) && !phoneLocked && phone !== (user.phone ?? '');
  const rankChanged = canEdit && rankEditable && String(rankId) !== String(user.rank_id ?? '');
  const savedUnit = user?.unit_id == null ? '' : String(user.unit_id);
  const savedDepartment = user?.department_id == null ? '' : String(user.department_id);
  const unitId = editedUnit ?? savedUnit;
  const departmentId = editedDepartment ?? savedDepartment;
  const unitChanged = unitEditable && unitId !== '' && unitId !== savedUnit;
  const departmentChanged = canEdit && Boolean(user) && departmentId !== savedDepartment;
  const departmentChoice = ownUnitDepartments(user, catalog, savedDepartment, unitId === '' ? null : Number(unitId));
  const noDepartmentOption = !departmentChoice.mustHave
    ? 'ללא מחלקה'
    : unitChanged
      ? departmentId === '' ? 'יש לבחור מחלקה' : undefined
      : savedDepartment !== '' ? undefined : 'ללא מחלקה';

  const mutation = useMutation({
    mutationFn: async ({ details, unit, department }) => {
      if (details) await peopleApi.setDetails(user.uuid, details);
      if (unit) return (await peopleApi.setUnit(user.uuid, unit.unitId, unit.departmentId)).data?.canceled_bookings;
      if (department !== undefined) await peopleApi.setDepartment(user.uuid, department);
      return 0;
    },
    onSuccess: async (canceled) => {
      toast(detailsSaved(canceled), 'ok');
      onClose();
      await Promise.all([invalidatePeople(client), canceled > 0 ? invalidateWork(client) : null]);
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
    if (!canEdit || !user || person.isError || person.isPending || mutation.isPending) return;
    const badPhone = phoneError(phone);
    setErrors(badPhone ? { phone: badPhone } : {});
    setFormError('');
    if (badPhone) return;
    if (!phoneChanged && !rankChanged && !unitChanged && !departmentChanged) {
      onClose();
      return;
    }
    if (unitChanged && departmentChoice.mustHave && departmentId === '') {
      setFormError(DEPARTMENT_REQUIRED);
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
      readOnly={!canEdit}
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
          {inactive ? <Notice tone="warn">{INACTIVE_DETAILS}</Notice> : canEdit ? null : <Notice tone="info">{DETAILS_VIEW_ONLY}</Notice>}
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
              disabled={!canEdit || phoneLocked || mutation.isPending}
              hint={canEdit && phoneLocked ? PHONE_LOCKED_HINT : undefined}
              onChange={(digits) => {
                setPhone(digits);
                clearErrors('phone');
              }}
              a11y={a11y('phone')}
              error={fieldError('phone')}
            />
            <RankField
              vaticanRank={rankEditable ? null : user.rank_name ?? ''}
              readOnly={!canEdit}
              rankName={user.rank_name}
              value={rankId}
              disabled={mutation.isPending}
              onChange={(value) => {
                setRankId(value);
                clearErrors('rankId');
              }}
              a11y={a11y('rankId')}
              error={fieldError('rankId')}
            />
          </div>

          <div className="cols2">
            {unitEditable ? (
              <Field as="div" label="יחידה" hint={READY_UNITS_HINT}>
                <UnitSelect
                  value={unitId}
                  options={units}
                  loading={org.isPending && units.length === 0}
                  disabled={mutation.isPending}
                  onChange={(value) => {
                    setUnitId(value);
                    setDepartmentId(value === savedUnit ? savedDepartment : '');
                    setFormError('');
                  }}
                />
              </Field>
            ) : (
              <Field label="יחידה" hint={unitFromVatican ? UNIT_FROM_VATICAN_HINT : undefined}>
                <input className="input" value={user.unit_name ?? ''} disabled />
              </Field>
            )}
            {SHOW_DEPARTMENTS ? (
              canEdit && departmentChoice.options.length ? (
                <Field label="מחלקה" hint={departmentChoice.hint}>
                  <Select
                    className="input"
                    options={departmentChoice.options}
                    all={noDepartmentOption}
                    value={departmentId}
                    disabled={mutation.isPending}
                    onChange={(event) => {
                      setDepartmentId(event.target.value);
                      setFormError('');
                    }}
                  />
                </Field>
              ) : (
                <Field label="מחלקה" hint={departmentChoice.hint}>
                  <input className="input" value={unitChanged ? 'ללא מחלקה' : user.department_name ?? 'ללא מחלקה'} disabled />
                </Field>
              )
            ) : null}
          </div>

          {unitEditable && org.isError ? <ErrorNotice error={org.error} onRetry={() => void org.refetch()} title="לא ניתן לטעון את רשימת היחידות." /> : null}
          <Notice show={unitChanged && savedUnit !== ''} tone="warn">{UNIT_CHANGE_CANCELS}</Notice>
          <FormError>{formError}</FormError>
        </form>
      )}
    </FormDialog>
  );
}

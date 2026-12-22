'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { useId, useMemo, useState } from 'react';
import { ErrorNotice, fieldErrors, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { Select } from '@/components/ui/Select';
import { useVaticanUnits } from '@/features/org/VaticanUnitSelect';
import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';
import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { phoneError } from './newUser';
import { DEPARTMENT_REQUIRED } from './permissions';
import { DETAILS_VIEW_ONLY, ownUnitDepartments, PHONE_LOCKED_HINT } from './userDepartment';
import { PhoneField } from './PhoneField';
import { RankField } from './RankField';
import { invalidatePeople, usePerson } from './queries';
import { UNIT_ADD_FIRST_HINT, UNIT_FROM_VATICAN_HINT, unitChoices } from './unitChoices';

/**
 * Everything the new-user form shows. Only the super admin changes it (2026-12-22); anyone else sees it all locked, without
 * a save button, and changes roles in the permissions dialog alone. The super admin may change:
 * - the phone and the rank, only while they are empty (a rank from Vatican, or a phone already there, stays as it is);
 * - the unit, only while it is not Vatican's (a unit linked to Vatican, is_unit_from_vatican, is locked); it is picked out
 *   of every unit Vatican sent, those not in the system yet shown but not pickable (unitChoices);
 * - the department, picked from the departments of the chosen unit; a unit with none yet leaves it locked with
 *   NO_DEPARTMENTS_YET.
 * A super admin (can_manage false: their roles and permissions are to be seen only) is shown to the super admin alone.
 */
export function UserDetailsDialog({ target, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const formId = useId();
  const person = usePerson(target);
  const user = person.data;
  const { me, catalog } = useSession();
  const canEdit = Boolean(me?.is_super_admin);
  const superAdmin = user?.can_manage === false;
  const rankEditable = Boolean(user) && !user.is_rank_from_vatican;
  const phoneLocked = Boolean(user) && String(user.phone ?? '').trim() !== '';
  const unitFromVatican = Boolean(user?.is_unit_from_vatican);
  const unitEditable = canEdit && Boolean(user) && !unitFromVatican;
  const vaticanUnits = useVaticanUnits(unitEditable);
  const units = useMemo(() => unitChoices(catalog?.units, vaticanUnits.data), [catalog?.units, vaticanUnits.data]);

  // null = untouched: the field shows what the server has.
  const [editedPhone, setPhone] = useState(null);
  const [editedRank, setRankId] = useState(null);
  const [editedUnit, setUnitId] = useState(null);
  const [editedDepartment, setDepartmentId] = useState(null);
  const [errors, setErrors] = useState({});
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
          {canEdit ? null : <Notice tone="info">{DETAILS_VIEW_ONLY}</Notice>}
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
                setErrors((current) => ({ ...current, phone: undefined }));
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
                setErrors((current) => ({ ...current, rankId: undefined }));
              }}
              a11y={a11y('rankId')}
              error={fieldError('rankId')}
            />
          </div>

          <div className="cols2">
            {unitEditable ? (
              <Field as="div" label="יחידה" hint={UNIT_ADD_FIRST_HINT}>
                <SearchSelect
                  value={unitId}
                  options={units}
                  optionValue={(choice) => choice.value}
                  optionLabel={(choice) => choice.label}
                  optionDisabled={(choice) => !choice.inSystem}
                  disabled={mutation.isPending}
                  placeholder={vaticanUnits.isPending ? 'טוען את רשימת היחידות…' : 'בחרו יחידה'}
                  searchPlaceholder="חיפוש לפי שם יחידה"
                  emptyText="לא נמצאו יחידות"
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

          <FormError>{formError}</FormError>
        </form>
      )}
    </FormDialog>
  );
}

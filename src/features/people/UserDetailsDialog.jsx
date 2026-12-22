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
import { DepartmentField } from './DepartmentField';
import { catalogDepartmentsOf, departmentChoices, departmentProblem, holdsControlOfficerPermission } from './departmentOptions';
import { phoneError } from './newUser';
import { DETAILS_VIEW_ONLY, NO_DEPARTMENTS_YET, PHONE_LOCKED_HINT } from './userDepartment';
import { PhoneField } from './PhoneField';
import { RankField } from './RankField';
import { invalidatePeople, usePerson } from './queries';
import { DetailsSaveFailure, saveUserDetails } from './userDetails';

const SAVED_TOAST = {
  details: 'פרטי המשתמש עודכנו.',
  department: 'המחלקה עודכנה.',
  unit: 'היחידה עודכנה.',
  'details,department': 'פרטי המשתמש והמחלקה עודכנו.',
  'details,unit': 'פרטי המשתמש והיחידה עודכנו.',
};
const FAILED = { details: 'עדכון פרטי המשתמש נכשל.', department: 'עדכון המחלקה נכשל.', unit: 'עדכון היחידה נכשל.' };

/**
 * Everything the new-user form shows. Only the super admin changes it (2026-12-22); anyone else sees it all locked, without
 * a save button, and changes roles in the permissions dialog alone. The super admin may change:
 * - the phone and the rank, only while they are empty (a rank from Vatican, or a phone already there, stays as it is);
 * - the unit (Vatican sets it only when there is none: moving a person between units is the super admin's call), and the
 *   department (Vatican never sets it), from the active departments of the chosen unit; a control officer (רמ"ד תו"ב)
 *   may only pick one shared with the app, and a unit with none yet leaves it locked with NO_DEPARTMENTS_YET.
 * Saving sends the phone / rank first, then the unit or the department; if the second step fails the first stays saved
 * and the dialog says which part failed.
 * A super admin (can_manage false: their roles and permissions are to be seen only) is shown to the super admin alone.
 */
export function UserDetailsDialog({ target, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const { me, catalog, departmentName } = useSession();
  const formId = useId();
  const person = usePerson(target);
  const user = person.data;
  const canEdit = Boolean(me?.is_super_admin);
  const superAdmin = user?.can_manage === false;
  const rankEditable = Boolean(user) && !user.is_rank_from_vatican;
  const phoneLocked = Boolean(user) && String(user.phone ?? '').trim() !== '';

  // null = untouched: the field shows what the server has.
  const [editedPhone, setPhone] = useState(null);
  const [editedRank, setRankId] = useState(null);
  const [editedUnit, setUnitId] = useState(null);
  const [editedDepartment, setDepartment] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [alreadySaved, setAlreadySaved] = useState('');

  const phone = editedPhone ?? user?.phone ?? '';
  const rankId = editedRank ?? user?.rank_id ?? '';
  const phoneChanged = canEdit && Boolean(user) && !phoneLocked && phone !== (user.phone ?? '');
  const rankChanged = canEdit && rankEditable && String(rankId) !== String(user.rank_id ?? '');
  const detailsChanged = phoneChanged || rankChanged;

  const currentUnit = user?.unit_id ?? null;
  const chosenUnit = canEdit && editedUnit ? Number(editedUnit) : currentUnit;
  const unitChanged = Boolean(user) && chosenUnit !== currentUnit;
  const currentDepartment = user?.department_id ?? null;
  const chosenDepartment = editedDepartment === null ? currentDepartment : editedDepartment === '' ? null : Number(editedDepartment);
  const departmentChanged = SHOW_DEPARTMENTS && canEdit && Boolean(user) && chosenDepartment !== currentDepartment;
  const officer = holdsControlOfficerPermission(user?.permissions);
  const departments = user ? catalogDepartmentsOf(catalog, chosenUnit) : [];
  const { options, knowsShared, currentOutside } = departmentChoices({
    departments,
    officer,
    currentDepartment,
    currentName: user?.department_name ?? departmentName(currentDepartment),
    unitChanged,
  });

  const mutation = useMutation({
    mutationFn: (plan) => saveUserDetails(peopleApi, user.uuid, plan),
    onSuccess: async ({ saved }) => {
      toast(SAVED_TOAST[saved.join()] ?? SAVED_TOAST.details, 'ok');
      onClose();
      await invalidatePeople(client);
    },
    onError: async (e, plan) => {
      const failure = e instanceof DetailsSaveFailure ? e : new DetailsSaveFailure(e, 'details', []);
      const what = FAILED[failure.failed] ?? FAILED.details;
      const apiError = toApiError(failure.cause, what);
      const fromServer = {};
      if (apiError.fieldErrors.phone?.[0]) fromServer.phone = apiError.fieldErrors.phone[0];
      if (apiError.fieldErrors.rank_id?.[0]) fromServer.rankId = apiError.fieldErrors.rank_id[0];
      if (apiError.fieldErrors.unit_id?.[0]) fromServer.unit = apiError.fieldErrors.unit_id[0];
      if (apiError.fieldErrors.department_id?.[0]) fromServer.department = apiError.fieldErrors.department_id[0];
      setErrors(fromServer);
      setFormError(Object.keys(fromServer).length ? '' : apiError.message === what ? what : `${what} ${apiError.message}`);
      if (failure.saved.includes('details')) {
        const sent = [plan?.body && 'phone' in plan.body && 'הטלפון', plan?.body && 'rank_id' in plan.body && 'הדרגה'].filter(Boolean);
        const notSaved = failure.failed === 'unit' ? 'היחידה' : 'המחלקה';
        setAlreadySaved(`${sent.join(' ו') || 'הפרטים'} ${sent.length === 1 ? 'נשמר' : 'נשמרו'}; רק ${notSaved} לא עודכנה.`);
        // the saved phone / rank become the server's values (the person query is refetched first, since
        // invalidatePeople skips it); the unit / department edit stays for another try
        await Promise.all([invalidatePeople(client), person.refetch()]);
        setPhone(null);
        setRankId(null);
      }
    },
  });

  function submit(event) {
    event.preventDefault();
    if (!canEdit || !user || person.isError || person.isPending || mutation.isPending) return;
    const badPhone = phoneError(phone);
    const badDepartment = (departmentChanged || unitChanged) && !superAdmin ? departmentProblem({ chosen: chosenDepartment, departments, options, knowsShared, officer }) : null;
    const problems = {};
    if (badPhone) problems.phone = badPhone;
    if (badDepartment) problems.department = badDepartment;
    setErrors(problems);
    setFormError('');
    setAlreadySaved('');
    if (badPhone || badDepartment) return;
    if (!detailsChanged && !unitChanged && !departmentChanged) {
      onClose();
      return;
    }
    let body = null;
    if (detailsChanged) {
      body = {};
      if (phoneChanged) body.phone = phone || null;
      if (rankChanged) body.rank_id = rankId === '' ? null : Number(rankId);
    }
    mutation.mutate({
      body,
      unitId: unitChanged ? chosenUnit : undefined,
      departmentId: unitChanged || departmentChanged ? chosenDepartment : undefined,
    });
  }

  const { a11y, error: fieldError } = fieldErrors(formId, errors);

  return (
    <FormDialog
      title={`פרטי משתמש: ${target.name ?? target.personalNumber ?? ''}`}
      onClose={onClose}
      readOnly={!canEdit}
      dirty={detailsChanged || unitChanged || departmentChanged}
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
            {canEdit ? (
              <Field label="יחידה" error={fieldError('unit')}>
                <Select
                  className="input"
                  options={catalog?.units ?? []}
                  value={chosenUnit === null ? '' : String(chosenUnit)}
                  disabled={mutation.isPending}
                  {...a11y('unit')}
                  onChange={(event) => {
                    setUnitId(event.target.value);
                    setDepartment(Number(event.target.value) === currentUnit && currentDepartment !== null ? String(currentDepartment) : '');
                    setErrors((current) => ({ ...current, unit: undefined, department: undefined }));
                  }}
                />
              </Field>
            ) : (
              <Field label="יחידה" hint="היחידה מגיעה מ־Vatican.">
                <input className="input" value={user.unit_name ?? ''} disabled />
              </Field>
            )}
            {!SHOW_DEPARTMENTS ? null : canEdit && superAdmin ? (
              <Field label="מחלקה" error={fieldError('department')}>
                <Select
                  className="input"
                  options={departments}
                  all="ללא מחלקה"
                  value={chosenDepartment === null ? '' : String(chosenDepartment)}
                  disabled={mutation.isPending}
                  {...a11y('department')}
                  onChange={(event) => {
                    setDepartment(event.target.value);
                    setErrors((current) => ({ ...current, department: undefined }));
                  }}
                />
              </Field>
            ) : canEdit && departments.length ? (
              <DepartmentField
                value={editedDepartment ?? (currentDepartment === null ? '' : String(currentDepartment))}
                chosen={chosenDepartment}
                departments={departments}
                options={options}
                currentOutside={currentOutside}
                officer={officer}
                disabled={mutation.isPending}
                onChange={(value) => {
                  setDepartment(value);
                  setErrors((current) => ({ ...current, department: undefined }));
                  setFormError('');
                }}
                a11y={a11y('department')}
                error={fieldError('department')}
              />
            ) : (
              <Field label="מחלקה" hint={departments.length ? undefined : NO_DEPARTMENTS_YET} tour="department-field">
                <input className="input" value={unitChanged ? 'ללא מחלקה' : user.department_name ?? 'ללא מחלקה'} disabled />
              </Field>
            )}
          </div>

          {alreadySaved ? <Notice tone="warn">{alreadySaved}</Notice> : null}
          <FormError>{formError}</FormError>
        </form>
      )}
    </FormDialog>
  );
}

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
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { DepartmentField } from './DepartmentField';
import { catalogDepartmentsOf, departmentChoices, departmentProblem, holdsControlOfficerPermission } from './departmentOptions';
import { phoneError } from './newUser';
import { PhoneField } from './PhoneField';
import { RankField } from './RankField';
import { invalidatePeople, usePerson } from './queries';
import { DetailsSaveFailure, saveUserDetails } from './userDetails';

const SAVED_TOAST = { details: 'פרטי המשתמש עודכנו.', department: 'המחלקה עודכנה.', both: 'פרטי המשתמש והמחלקה עודכנו.' };

/**
 * Everything the new-user form shows, locked, except: the phone, the rank while Vatican gives none, and the department
 * (Vatican never sets it). The department lists the active departments of the user's unit; a control officer
 * (רמ"ד תו"ב) may only pick one shared with the app. The unit stays read-only. Saving sends the phone / rank first, then
 * the department; if the second step fails the first stays saved and the dialog says which part failed.
 * For a person nobody changes from here (a super admin: can_manage false) all of it is locked.
 */
export function UserDetailsDialog({ target, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const { catalog, departmentName } = useSession();
  const formId = useId();
  const person = usePerson(target);
  const user = person.data;
  const seenOnly = user?.can_manage === false;
  const rankEditable = Boolean(user) && !user.is_rank_from_vatican && !seenOnly;

  // null = untouched: the field shows what the server has.
  const [editedPhone, setPhone] = useState(null);
  const [editedRank, setRankId] = useState(null);
  const [editedDepartment, setDepartment] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [alreadySaved, setAlreadySaved] = useState('');

  const phone = editedPhone ?? user?.phone ?? '';
  const rankId = editedRank ?? user?.rank_id ?? '';
  const phoneChanged = Boolean(user) && phone !== (user.phone ?? '');
  const rankChanged = rankEditable && String(rankId) !== String(user.rank_id ?? '');
  const detailsChanged = phoneChanged || rankChanged;

  const currentDepartment = user?.department_id ?? null;
  const chosenDepartment = editedDepartment === null ? currentDepartment : editedDepartment === '' ? null : Number(editedDepartment);
  const departmentChanged = SHOW_DEPARTMENTS && Boolean(user) && chosenDepartment !== currentDepartment;
  const officer = holdsControlOfficerPermission(user?.permissions);
  const departments = user ? catalogDepartmentsOf(catalog, user.unit_id ?? null) : [];
  const { options, knowsShared, currentOutside } = departmentChoices({
    departments,
    officer,
    currentDepartment,
    currentName: user?.department_name ?? departmentName(currentDepartment),
  });

  const mutation = useMutation({
    mutationFn: (plan) => saveUserDetails(peopleApi, user.uuid, plan),
    onSuccess: async ({ saved }) => {
      toast(saved.length > 1 ? SAVED_TOAST.both : SAVED_TOAST[saved[0]], 'ok');
      onClose();
      await invalidatePeople(client);
    },
    onError: async (e, plan) => {
      const failure = e instanceof DetailsSaveFailure ? e : new DetailsSaveFailure(e, 'details', []);
      const what = failure.failed === 'department' ? 'עדכון המחלקה נכשל.' : 'עדכון פרטי המשתמש נכשל.';
      const apiError = toApiError(failure.cause, what);
      const fromServer = {};
      if (apiError.fieldErrors.phone?.[0]) fromServer.phone = apiError.fieldErrors.phone[0];
      if (apiError.fieldErrors.rank_id?.[0]) fromServer.rankId = apiError.fieldErrors.rank_id[0];
      if (apiError.fieldErrors.department_id?.[0]) fromServer.department = apiError.fieldErrors.department_id[0];
      setErrors(fromServer);
      setFormError(Object.keys(fromServer).length ? '' : apiError.message === what ? what : `${what} ${apiError.message}`);
      if (failure.saved.includes('details')) {
        const sent = [plan?.body && 'phone' in plan.body && 'הטלפון', plan?.body && 'rank_id' in plan.body && 'הדרגה'].filter(Boolean);
        setAlreadySaved(`${sent.join(' ו') || 'הפרטים'} ${sent.length === 1 ? 'נשמר' : 'נשמרו'}; רק המחלקה לא עודכנה.`);
        // the saved phone / rank become the server's values (the person query is refetched first, since
        // invalidatePeople skips it); the department edit stays for another try
        await Promise.all([invalidatePeople(client), person.refetch()]);
        setPhone(null);
        setRankId(null);
      }
    },
  });

  function submit(event) {
    event.preventDefault();
    if (!user || seenOnly || person.isError || person.isPending || mutation.isPending) return;
    const badPhone = phoneError(phone);
    const badDepartment = departmentChanged ? departmentProblem({ chosen: chosenDepartment, departments, options, knowsShared, officer }) : null;
    const problems = {};
    if (badPhone) problems.phone = badPhone;
    if (badDepartment) problems.department = badDepartment;
    setErrors(problems);
    setFormError('');
    setAlreadySaved('');
    if (badPhone || badDepartment) return;
    if (!detailsChanged && !departmentChanged) {
      onClose();
      return;
    }
    let body = null;
    if (detailsChanged) {
      body = {};
      if (phoneChanged) body.phone = phone || null;
      if (rankChanged) body.rank_id = rankId === '' ? null : Number(rankId);
    }
    mutation.mutate({ body, departmentId: departmentChanged ? chosenDepartment : undefined });
  }

  const { a11y, error: fieldError } = fieldErrors(formId, errors);

  return (
    <FormDialog
      title={`פרטי משתמש: ${target.name ?? target.personalNumber ?? ''}`}
      onClose={onClose}
      dirty={detailsChanged || departmentChanged}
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
              <DepartmentField
                value={editedDepartment ?? (currentDepartment === null ? '' : String(currentDepartment))}
                chosen={chosenDepartment}
                departments={departments}
                options={options}
                currentOutside={currentOutside}
                officer={officer}
                disabled={seenOnly || mutation.isPending}
                onChange={(value) => {
                  setDepartment(value);
                  setErrors((current) => ({ ...current, department: undefined }));
                  setFormError('');
                }}
                a11y={a11y('department')}
                error={fieldError('department')}
              />
            ) : null}
          </div>

          {alreadySaved ? <Notice tone="warn">{alreadySaved}</Notice> : null}
          <FormError>{formError}</FormError>
        </form>
      )}
    </FormDialog>
  );
}

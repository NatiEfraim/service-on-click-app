'use client';

import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Select } from '@/components/ui/Select';
import { UnitSteps } from '@/features/org/UnitSteps';
import { activeDepartments, missingStep } from '@/features/org/unitReadiness';
import { useOrgUnits } from '@/features/org/useOrgUnits';
import { useVaticanUnits } from '@/features/org/VaticanUnitSelect';
import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ErrorNotice, fieldErrors, FormError, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';
import { PERSONAL_NUMBER_PATTERN } from '@/lib/patterns';
import { useDebounced } from '@/lib/useDebounced';
import { useFormErrors } from '@/lib/useFormErrors';

import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { digitsOnly, fieldOfServerError, FULL_NAME_MAX, PERSONAL_NUMBER_MAX, toNewUserBody, validateNewUser } from './newUser';
import { invalidatePeople } from './queries';
import { PhoneField } from './PhoneField';
import { RankField } from './RankField';
import { UnitSelect } from './UnitSelect';
import { PHONE_LOCKED_HINT } from './userDepartment';
import { lookupState } from './vaticanLookup';
import { userDetails } from './userDetails';
import {
  DEPARTMENT_FROM_VATICAN_HINT,
  NO_READY_UNITS,
  otherDepartmentHint,
  READY_UNITS_HINT,
  UNIT_FROM_VATICAN_HINT,
  unitChoices,
  vaticanDepartmentOf,
  vaticanUnitOf,
} from './unitChoices';

export function NewUserDialog({ onClose, onCreated }) {
  const client = useQueryClient();
  const toast = useToast();
  const { me } = useSession();
  const formId = useId();

  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [personalNumber, setPersonalNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [chosenUnit, setChosenUnit] = useState(null);
  const [chosenDepartment, setChosenDepartment] = useState('');
  const [rankId, setRankId] = useState('');
  const { errors, setErrors, clearErrors } = useFormErrors();
  const [formError, setFormError] = useState('');

  const settledNumber = useDebounced(personalNumber, 500);
  const validNumber = PERSONAL_NUMBER_PATTERN.test(personalNumber);
  const settled = validNumber && settledNumber === personalNumber;
  const lookup = useQuery({
    queryKey: ['vatican-new-user', settledNumber],
    queryFn: ({ signal }) => peopleApi.lookupVatican(settledNumber, signal),
    enabled: settled,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const { person, notFound, ready } = lookupState(personalNumber, settledNumber, lookup);
  const details = userDetails(person, { firstName, surname, phone });
  const lookupError = settled && lookup.isError && !notFound
    ? lookup.error.status === 503 ? 'לא ניתן לגשת ל־Vatican כרגע, נסו שוב בעוד כמה דקות.' : lookup.error.message
    : '';
  const vaticanRank = person?.rank?.trim() || null;

  const org = useOrgUnits();
  const vaticanUnit = vaticanUnitOf(person, org.data);
  const vaticanUnits = useVaticanUnits(ready && !vaticanUnit.locked);
  const choices = useMemo(() => unitChoices(org.data, vaticanUnits.data), [org.data, vaticanUnits.data]);
  const openChoices = choices.filter((choice) => choice.missing === null);
  const ownUnit = openChoices.find((choice) => choice.unitId === me.user.unit_id)?.value ?? '';
  const unitChoice = chosenUnit ?? ownUnit;
  const unit = vaticanUnit.locked ? vaticanUnit.unit : org.data?.find((row) => String(row.id) === unitChoice) ?? null;
  const closedUnit = vaticanUnit.locked || unit ? missingStep(unit, vaticanUnit.vaticanId) !== null : openChoices.length === 0;
  const departments = activeDepartments(unit);
  const vaticanDepartment = vaticanDepartmentOf(person, departments);
  const departmentId = vaticanDepartment.department ? String(vaticanDepartment.department.id) : chosenDepartment;

  const mutation = useMutation({
    mutationFn: async ({ body, rank }) => {
      const result = await peopleApi.createUser(body);
      if (rank && result.data?.uuid) {
        try {
          await peopleApi.setDetails(result.data.uuid, { rank_id: rank });
        } catch (e) {
          return { ...result, rankError: toApiError(e, 'שמירת הדרגה נכשלה.').message };
        }
      }
      return result;
    },
    onSuccess: async (result) => {
      if (result.rankError) toast(`המשתמש נוצר, אך הדרגה לא נשמרה (${result.rankError}). אפשר לבחור אותה בפרטי המשתמש.`, 'bad');
      else if (vaticanRank && !result.data?.rank_name) toast(`המשתמש נוצר בלי דרגה: הדרגה ${vaticanRank} עוד לא במערכת. יש למשוך את הדרגות במסך משיכה מ-Vatican, או לבחור דרגה בפרטי המשתמש.`, 'bad');
      else toast(result.message || 'המשתמש נוצר.', 'ok');
      onCreated(result.data);
      onClose();
      await invalidatePeople(client);
    },
    onError: (e) => {
      const apiError = toApiError(e, 'יצירת המשתמש נכשלה.');
      const fromServer = {};
      for (const [key, messages] of Object.entries(apiError.fieldErrors)) {
        const field = fieldOfServerError(key);
        if (field && messages[0] && !fromServer[field]) fromServer[field] = messages[0];
      }
      setErrors(fromServer);
      if (fromServer.departmentId) setChosenDepartment('');
      if (fromServer.unitId || fromServer.departmentId) void org.refetch();
      setFormError(Object.keys(fromServer).length ? '' : apiError.message);
    },
  });

  const canSave = ready && !lookup.isFetching && org.isSuccess && !closedUnit;

  function submit(event) {
    event.preventDefault();
    if (!canSave || mutation.isPending) return;
    const input = { fullName: details.fullName, personalNumber: person?.personal_number ?? personalNumber, phone: details.phone };
    const found = validateNewUser(input, { name: details.firstNameLocked && details.surnameLocked, phone: details.phoneLocked });
    if (!details.firstName.trim()) found.firstName = 'יש להזין שם פרטי';
    if (!details.surname.trim()) found.surname = 'יש להזין שם משפחה';
    if (found.firstName || found.surname) delete found.fullName;
    if (!unit) found.unitId = 'יש לבחור יחידה';
    else if (SHOW_DEPARTMENTS && !departmentId) found.departmentId = 'יש לבחור מחלקה';
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    mutation.mutate({
      body: toNewUserBody(input, { unitId: unit.id, departmentId: departmentId ? Number(departmentId) : null }),
      rank: !vaticanRank && rankId !== '' ? Number(rankId) : null,
    });
  }

  const { a11y, error: fieldError } = fieldErrors(formId, errors);

  return (
    <FormDialog
      dirty={[firstName, surname, personalNumber, phone, chosenDepartment, rankId].some((value) => String(value).trim() !== '')}
      title="משתמש חדש"
      onClose={onClose}
      busy={mutation.isPending}
      submitLabel="יצירה"
      submitDisabled={!canSave}
      formId={formId}
    >
      <form id={formId} onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
        <div className="cols2">
          <div>
            <Field label="מספר אישי">
              <input className="input" value={personalNumber} inputMode="numeric" dir="rtl"
                maxLength={PERSONAL_NUMBER_MAX} autoComplete="off" required placeholder="7 או 8 ספרות"
                disabled={mutation.isPending} aria-describedby={formId + '-lookup-status'}
                onChange={(event) => {
                  setPersonalNumber(digitsOnly(event.target.value, PERSONAL_NUMBER_MAX));
                  setFirstName(''); setSurname(''); setPhone(''); setChosenDepartment(''); setRankId('');
                  setChosenUnit(null);
                  setErrors({}); setFormError('');
                }} {...a11y('personalNumber')} />
            </Field>
            {fieldError('personalNumber')}
          </div>
          <Field label="תעודת זהות" hint={ready && !person?.personal_id ? 'לא התקבלה מ־Vatican.' : 'מגיעה מ־Vatican בלבד.'}>
            <input className="input" value={person?.personal_id ?? ''} disabled dir="rtl" />
          </Field>
        </div>
        <div id={formId + '-lookup-status'} aria-live="polite">
          {!validNumber ? <p className="ppl-summary">יש להזין מספר אישי כדי לבדוק את הפרטים ב־Vatican.</p>
            : !settled || lookup.isFetching ? <p className="ppl-summary">מחפש ב־Vatican…</p>
              : person ? <p className="ppl-summary">המשתמש נמצא ב־Vatican. הפרטים שהתקבלו נעולים לעריכה; אפשר להשלים פרטים חסרים.</p>
                : notFound ? <p className="ppl-summary">המספר האישי לא נמצא ב־Vatican. אפשר להזין את הפרטים ידנית.</p> : null}
          <FormError>{lookupError}</FormError>
          {lookupError ? <Button size="sm" onClick={() => void lookup.refetch()}>ניסיון נוסף</Button> : null}
        </div>
        <fieldset disabled={!ready || lookup.isFetching || mutation.isPending} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: 'grid', gap: 14 }}>

        <div className="cols2">
          <div>
            <Field label="שם פרטי">
              <input className="input" value={details.firstName} disabled={details.firstNameLocked}
                maxLength={FULL_NAME_MAX} autoComplete="off" required
                onChange={(event) => {
                  setFirstName(event.target.value);
                  clearErrors('firstName', 'fullName');
                }} {...a11y('firstName')} />
            </Field>
            {fieldError('firstName')}
          </div>
          <div>
            <Field label="שם משפחה">
              <input className="input" value={details.surname} disabled={details.surnameLocked}
                maxLength={FULL_NAME_MAX} autoComplete="off" required
                onChange={(event) => {
                  setSurname(event.target.value);
                  clearErrors('surname', 'fullName');
                }} {...a11y('surname')} />
            </Field>
            {fieldError('surname')}
          </div>
        </div>
        {fieldError('fullName')}

        <div className="cols2">
          <PhoneField value={details.phone} disabled={details.phoneLocked} hint={details.phoneLocked ? PHONE_LOCKED_HINT : undefined}
            onChange={(value) => {
              setPhone(value);
              clearErrors('phone');
            }} a11y={a11y('phone')} error={fieldError('phone')} />
          {ready ? <RankField vaticanRank={vaticanRank} value={rankId} onChange={setRankId} a11y={a11y('rankId')} /> : null}
        </div>

        <div className="cols2">
          <div>
            {vaticanUnit.locked ? (
              <Field label="יחידה" hint={UNIT_FROM_VATICAN_HINT}>
                <input className="input" value={vaticanUnit.name} disabled />
              </Field>
            ) : (
              <Field as="div" label="יחידה" hint={READY_UNITS_HINT}>
                <UnitSelect
                  value={unitChoice}
                  options={choices}
                  loading={org.isPending}
                  onChange={(value) => {
                    setChosenUnit(value);
                    setChosenDepartment('');
                    clearErrors('unitId', 'departmentId');
                  }}
                  {...a11y('unitId')}
                />
              </Field>
            )}
            {fieldError('unitId')}
          </div>
          {SHOW_DEPARTMENTS ? (
          <div>
            {vaticanDepartment.department ? (
              <Field label="מחלקה" hint={DEPARTMENT_FROM_VATICAN_HINT}>
                <input className="input" value={vaticanDepartment.department.name} disabled />
              </Field>
            ) : (
              <Field label="מחלקה" hint={vaticanDepartment.name ? otherDepartmentHint(vaticanDepartment.name, departments) : undefined}>
                <Select
                  className="input"
                  value={departmentId}
                  onChange={(event) => {
                    setChosenDepartment(event.target.value);
                    clearErrors('departmentId');
                  }}
                  all="בחרו מחלקה"
                  options={departments}
                  optionLabel={(department) => department.name}
                  disabled={departments.length === 0}
                  {...a11y('departmentId')}
                />
              </Field>
            )}
            {fieldError('departmentId')}
          </div>
          ) : null}
        </div>

        </fieldset>
        {ready && org.isSuccess && closedUnit ? (
          vaticanUnit.locked || unit
            ? <UnitSteps unit={unit} vaticanId={vaticanUnit.vaticanId} />
            : <Notice tone="warn">{NO_READY_UNITS}</Notice>
        ) : null}
        {org.isError ? <ErrorNotice error={org.error} onRetry={() => void org.refetch()} title="לא ניתן לטעון את רשימת היחידות." /> : null}
        <FormError>{formError}</FormError>
      </form>
    </FormDialog>
  );
}

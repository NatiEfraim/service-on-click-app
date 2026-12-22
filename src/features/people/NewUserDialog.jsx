'use client';

import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { Select } from '@/components/ui/Select';
import { useVaticanUnits } from '@/features/org/VaticanUnitSelect';
import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { fieldErrors, FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';
import { PERSONAL_NUMBER_PATTERN } from '@/lib/patterns';
import { useDebounced } from '@/lib/useDebounced';

import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { digitsOnly, fieldOfServerError, FULL_NAME_MAX, PERSONAL_NUMBER_MAX, toNewUserBody, validateNewUser } from './newUser';
import { invalidatePeople } from './queries';
import { PhoneField } from './PhoneField';
import { RankField } from './RankField';
import { lookupState } from './vaticanLookup';
import { userDetails } from './userDetails';
import { UNIT_ADD_FIRST_HINT, UNIT_FROM_VATICAN_HINT, unitChoices, vaticanUnitOf } from './unitChoices';

export function NewUserDialog({ onClose, onCreated }) {
  const client = useQueryClient();
  const toast = useToast();
  const { me, catalog } = useSession();
  const formId = useId();

  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [personalNumber, setPersonalNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [chosenUnit, setChosenUnit] = useState(me.user.unit_id ?? catalog.units[0]?.id ?? 0);
  const [departmentId, setDepartmentId] = useState('');
  const [rankId, setRankId] = useState('');
  const [errors, setErrors] = useState({});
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
  // Vatican's rank is kept as is; without one, a rank picked here is set right after the user is created.
  const vaticanRank = person?.rank?.name?.trim() || null;

  // Vatican's unit, when it gives one we know: locked to it, or - only on Vatican's list - the creation waits until it is
  // added to the system. Otherwise the super admin picks out of every unit Vatican sent (2026-12-22).
  const vaticanUnit = vaticanUnitOf(person);
  const vaticanUnits = useVaticanUnits(Boolean(me.is_super_admin) && ready && !vaticanUnit.locked);
  const units = useMemo(() => unitChoices(catalog.units, vaticanUnits.data), [catalog.units, vaticanUnits.data]);
  const unitId = vaticanUnit.locked ? vaticanUnit.unitId : me.is_super_admin ? chosenUnit : me.user.unit_id;
  const departments = catalog.departments.filter((department) => department.unit_id === unitId && department.is_active !== false);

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
      if (fromServer.departmentId) setDepartmentId('');
      setFormError(Object.keys(fromServer).length ? '' : apiError.message);
    },
  });

  function submit(event) {
    event.preventDefault();
    if (!ready || lookup.isFetching || mutation.isPending) return;
    // Vatican's unit is not in the system yet: the unit field already says so; nothing is created.
    if (vaticanUnit.problem) return;
    const input = { fullName: details.fullName, personalNumber: person?.personal_number ?? personalNumber, phone: details.phone };
    const found = validateNewUser(input);
    if (!details.firstName.trim()) found.firstName = 'יש להזין שם פרטי';
    if (!details.surname.trim()) found.surname = 'יש להזין שם משפחה';
    // every user belongs to a department; only a unit that has none leaves it empty
    if (SHOW_DEPARTMENTS && !departmentId && departments.length > 0) found.departmentId = 'יש לבחור מחלקה';
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    mutation.mutate({
      body: toNewUserBody(input, {
        unitId: me.is_super_admin ? unitId : undefined,
        departmentId: departmentId ? Number(departmentId) : null,
      }),
      rank: !vaticanRank && rankId !== '' ? Number(rankId) : null,
    });
  }

  const { a11y, error: fieldError } = fieldErrors(formId, errors);

  return (
    <FormDialog
      dirty={[firstName, surname, personalNumber, phone, departmentId, rankId].some((value) => String(value).trim() !== '')}
      title="משתמש חדש"
      onClose={onClose}
      busy={mutation.isPending}
      submitLabel="יצירה"
      submitDisabled={!ready || lookup.isFetching}
      formId={formId}
    >
      <form id={formId} onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
        <div>
          <Field label="מספר אישי">
            <input className="input" value={personalNumber} inputMode="numeric" dir="rtl"
              maxLength={PERSONAL_NUMBER_MAX} autoComplete="off" required placeholder="7 או 8 ספרות"
              disabled={mutation.isPending} aria-describedby={formId + '-lookup-status'}
              onChange={(event) => {
                setPersonalNumber(digitsOnly(event.target.value, PERSONAL_NUMBER_MAX));
                setFirstName(''); setSurname(''); setPhone(''); setDepartmentId(''); setRankId('');
                setChosenUnit(me.user.unit_id ?? catalog.units[0]?.id ?? 0);
                setErrors({}); setFormError('');
              }} {...a11y('personalNumber')} />
          </Field>
          {fieldError('personalNumber')}
        </div>
        <div id={formId + '-lookup-status'} aria-live="polite">
          {!validNumber ? <p className="ppl-summary">יש להזין מספר אישי כדי לבדוק את הפרטים ב־Vatican.</p>
            : !settled || lookup.isFetching ? <p className="ppl-summary">מחפש ב־Vatican…</p>
              : person ? <p className="ppl-summary">המשתמש נמצא ב־Vatican. הפרטים שהתקבלו נעולים לעריכה; אפשר להשלים פרטים חסרים.</p>
                : notFound ? <p className="ppl-summary">המספר האישי לא נמצא ב־Vatican. אפשר להזין את הפרטים ידנית.</p> : null}
          <FormError>{lookupError}</FormError>
          {lookupError ? <Button size="sm" onClick={() => void lookup.refetch()}>ניסיון נוסף</Button> : null}
        </div>
        {person?.personal_id ? (
          <Field label="תעודת זהות">
            <input className="input" value={person.personal_id} readOnly dir="ltr" />
          </Field>
        ) : null}
        <fieldset disabled={!ready || lookup.isFetching || mutation.isPending} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: 'grid', gap: 14 }}>

        <div className="cols2">
          <div>
            <Field label="שם פרטי">
              <input className="input" value={details.firstName} disabled={details.firstNameLocked}
                maxLength={FULL_NAME_MAX} autoComplete="off" required
                onChange={(event) => setFirstName(event.target.value)} {...a11y('firstName')} />
            </Field>
            {fieldError('firstName')}
          </div>
          <div>
            <Field label="שם משפחה">
              <input className="input" value={details.surname} disabled={details.surnameLocked}
                maxLength={FULL_NAME_MAX} autoComplete="off" required
                onChange={(event) => setSurname(event.target.value)} {...a11y('surname')} />
            </Field>
            {fieldError('surname')}
          </div>
        </div>
        {fieldError('fullName')}

        <div className="cols2">
          <PhoneField value={details.phone} readOnly={details.phoneLocked} onChange={setPhone} a11y={a11y('phone')} error={fieldError('phone')} />
          {ready ? <RankField vaticanRank={vaticanRank} value={rankId} onChange={setRankId} a11y={a11y('rankId')} /> : null}
        </div>

        <div className="cols2">
          {!me.is_super_admin ? null : vaticanUnit.locked ? (
            <div>
              <Field label="יחידה" hint={vaticanUnit.problem ? undefined : UNIT_FROM_VATICAN_HINT}>
                <input className="input" value={vaticanUnit.name ?? ''} disabled />
              </Field>
              <FormError>{vaticanUnit.problem}</FormError>
            </div>
          ) : (
            <Field as="div" label="יחידה" hint={UNIT_ADD_FIRST_HINT}>
              <SearchSelect
                value={String(chosenUnit)}
                options={units}
                optionValue={(choice) => choice.value}
                optionLabel={(choice) => choice.label}
                optionDisabled={(choice) => !choice.inSystem}
                placeholder={vaticanUnits.isPending ? 'טוען את רשימת היחידות…' : 'בחרו יחידה'}
                searchPlaceholder="חיפוש לפי שם יחידה"
                emptyText="לא נמצאו יחידות"
                onChange={(value) => {
                  setChosenUnit(Number(value));
                  setDepartmentId('');
                }}
              />
            </Field>
          )}
          {SHOW_DEPARTMENTS ? (
          <div>
            <Field label="מחלקה">
              <Select
                className="input"
                value={departmentId}
                onChange={(event) => {
                  setDepartmentId(event.target.value);
                  setErrors((current) => ({ ...current, departmentId: undefined }));
                }}
                all={departments.length ? 'בחרו מחלקה' : 'ללא מחלקה'}
                options={departments}
                optionLabel={(department) => department.name}
                {...a11y('departmentId')}
              />
            </Field>
            {fieldError('departmentId')}
          </div>
          ) : null}
        </div>

        </fieldset>
        <FormError>{formError}</FormError>
      </form>
    </FormDialog>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { fieldErrors, FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { orgApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';
import {
  APPLICATION_ID_CONFIRM,
  applicationIdChanged,
  APPLICATION_SYNC_HINT,
  cleanCode,
  cleanNameEn,
  CODE_MAX,
  INTERNAL_NAME_HINT,
  isUnnamed,
  NAME_EN_MAX,
  NAME_MAX,
  NO_VATICAN_LINK,
  suggestedApplicationName,
  UNIT_APPLICATION_NAME_HINT,
  validateApplicationFields,
  validateUnit,
  VATICAN_LINK_HINT,
  VATICAN_LINKED_HINT,
  VATICAN_NAME_MAX,
  vaticanLinkConfirm,
} from './rules';
import { ApplicationIdField } from './ApplicationIdField';
import { ApplicationNameField } from './ApplicationNameField';
import { useAfterOrgChange } from './useAfterOrgChange';
import './org.css';

export function UnitDialog({ unit, units, onClose, onSaved }) {
  const afterChange = useAfterOrgChange();
  const formId = useId();
  const confirm = useConfirm();
  const submitting = useRef(false);

  const [code, setCode] = useState(unit?.code ?? '');
  const [name, setName] = useState(unit && !isUnnamed(unit) ? unit.name : '');
  const linked = Boolean(unit?.vatican_id);
  const [vaticanId, setVaticanId] = useState('');
  const vatican = useQuery({ queryKey: ['org', 'vatican-units'], queryFn: ({ signal }) => orgApi.vaticanUnits(signal), enabled: !linked });
  const vaticanChoices = (vatican.data ?? []).filter((choice) => !choice.used);
  const chosen = vaticanChoices.find((choice) => choice.vatican_id === vaticanId) ?? null;
  const [nameEn, setNameEn] = useState(unit?.name_en ?? '');
  const [applicationId, setApplicationId] = useState(unit && unit.application_id !== unit.id ? String(unit.application_id) : '');
  // null until typed by hand: until then the application name goes along with the unit's name (a new unit's is Vatican's)
  const [typedApplicationName, setTypedApplicationName] = useState(null);
  const [start] = useState({ code, name, nameEn, applicationId, applicationName: unit?.application_name ?? '' });
  const applicationName = typedApplicationName ?? suggestedApplicationName({ name: unit ? name : chosen?.name ?? '', startName: start.name, saved: start.applicationName });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const mutation = useSaveMutation({
    mutationFn: (input) => (unit ? orgApi.updateUnit(unit.id, input) : orgApi.createUnit(input)),
    success: (result) => result.message || 'היחידה נשמרה.',
    reload: afterChange,
    onSaved: (result) => {
      onSaved(result.data.id);
      onClose();
    },
    onFailed: (error) => setFormError(error.message || 'השמירה נכשלה.'),
    onHandled: onClose,
  });

  const { a11y, error } = fieldErrors(formId, errors);

  async function submit(event) {
    event.preventDefault();
    if (submitting.current || mutation.isPending) return;
    submitting.current = true;
    try {
      await submitOnce(event);
    } finally {
      submitting.current = false;
    }
  }

  async function submitOnce(event) {
    event.preventDefault();
    if (mutation.isPending) return;
    setFormError('');
    const others = units.filter((other) => other.id !== unit?.id);
    const unitErrors = validateUnit({ code, name: unit ? name : chosen?.name ?? '' }, others, linked);
    if (!unit) {
      delete unitErrors.name;
      if (!chosen) unitErrors.vatican_id = 'יש לבחור יחידה מתוך רשימת Vatican';
    }
    const found = { ...unitErrors, ...validateApplicationFields({ nameEn, applicationName, applicationId, rowId: unit?.id, takenNames: others.map((other) => other.application_name) }) };
    setErrors(found);
    if (Object.keys(found).length) return;
    if (unit && applicationIdChanged(applicationId, start.applicationId, unit.id) && !(await confirm(APPLICATION_ID_CONFIRM))) return;
    if (unit && chosen && !(await confirm(vaticanLinkConfirm(code.trim().toUpperCase(), chosen.name)))) return;
    mutation.mutate({
      code: code.trim().toUpperCase(),
      ...(unit ? { name: name.trim() } : {}),
      application_name: applicationName.trim(),
      ...(chosen ? { vatican_id: chosen.vatican_id } : {}),
      name_en: nameEn.trim(),
      application_id: applicationId.trim(),
    });
  }

  return (
    <FormDialog
      dirty={code !== start.code || name !== start.name || applicationName !== start.applicationName || vaticanId !== '' || nameEn !== start.nameEn || applicationId !== start.applicationId}
      title={unit ? `עריכת היחידה ${unit.code}` : 'יחידה חדשה'}
      onClose={onClose}
      busy={mutation.isPending}
      formId={formId}
    >
      <form id={formId} onSubmit={submit} noValidate style={{ display: 'grid', gap: 16 }}>
        {linked ? (
          <Field label="יחידה ב-Vatican" hint={VATICAN_LINKED_HINT}>
            <input className="input" value={unit.vatican_name || unit.vatican_id} disabled />
          </Field>
        ) : (
          <Field as="div" label={unit ? 'יחידה ב-Vatican (לא חובה)' : 'יחידה ב-Vatican'} error={error('vatican_id')} hint={unit ? VATICAN_LINK_HINT : undefined}>
            <SearchSelect
              value={vaticanId}
              disabled={vatican.isPending || vatican.isError || vaticanChoices.length === 0}
              placeholder={vatican.isPending ? 'טוען את רשימת היחידות…' : 'בחרו יחידה'}
              searchPlaceholder="חיפוש לפי שם יחידה"
              emptyText="לא נמצאו יחידות"
              options={unit && vatican.isSuccess ? [NO_VATICAN_LINK, ...vaticanChoices] : vaticanChoices}
              optionValue={(choice) => choice.vatican_id}
              optionLabel={(choice) => choice.name}
              {...a11y('vatican_id')}
              onChange={setVaticanId}
            />
          </Field>
        )}
        {!linked && vatican.isError ? <FormError>{vatican.error?.message || 'לא ניתן לטעון את רשימת היחידות מ-Vatican.'}</FormError> : null}
        {!linked && vatican.isSuccess && vaticanChoices.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            {vatican.data.length === 0
              ? 'רשימת היחידות מ-Vatican עדיין ריקה. היא מתעדכנת כל לילה ב-00:00.'
              : 'כל היחידות מ-Vatican כבר קיימות במערכת.'}
          </p>
        ) : null}
        <div className="cols2">
          <Field label="אות היחידה" error={error('code')} hint="עד 3 אותיות באנגלית">
            <input
              className="input org-code"
              dir="ltr"
              style={{ textAlign: 'start' }}
              value={code}
              maxLength={CODE_MAX}
              autoComplete="off"
              placeholder="H"
              {...a11y('code')}
              onChange={(event) => setCode(cleanCode(event.target.value))}
            />
          </Field>
          {unit ? (
            <Field label="שם היחידה (פנימי)" error={error('name')}>
              <input
                className="input"
                value={name}
                maxLength={linked ? VATICAN_NAME_MAX : NAME_MAX}
                autoComplete="off"
                placeholder="למשל: כנף צפון"
                {...a11y('name')}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
          ) : (
            <ApplicationIdField
              value={applicationId}
              onChange={setApplicationId}
              rowId={undefined}
              noun="היחידה"
              error={error('application_id')}
              inputProps={a11y('application_id')}
            />
          )}
        </div>
        <ApplicationNameField
          value={applicationName}
          onChange={setTypedApplicationName}
          placeholder={code || 'H'}
          emptyHint={UNIT_APPLICATION_NAME_HINT}
          error={error('application_name')}
          inputProps={a11y('application_name')}
        />
        <div className="cols2">
          <Field label="שם באנגלית (לא חובה)" error={error('name_en')}>
            <input
              className="input"
              dir="ltr"
              style={{ textAlign: 'start' }}
              value={nameEn}
              maxLength={NAME_EN_MAX}
              autoComplete="off"
              placeholder="North Wing"
              {...a11y('name_en')}
              onChange={(event) => setNameEn(cleanNameEn(event.target.value))}
            />
          </Field>
          {unit ? (
            <ApplicationIdField
              value={applicationId}
              onChange={setApplicationId}
              rowId={unit.id}
              noun="היחידה"
              error={error('application_id')}
              inputProps={a11y('application_id')}
            />
          ) : null}
        </div>
        <p className="small muted" style={{ margin: 0, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
          {INTERNAL_NAME_HINT} {APPLICATION_SYNC_HINT}
        </p>
        <FormError>{formError}</FormError>
      </form>
    </FormDialog>
  );
}

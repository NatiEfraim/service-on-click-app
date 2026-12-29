'use client';

import { useId, useRef, useState } from 'react';
import { fieldErrors, FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { orgApi } from '@/lib/api/endpoints';
import { useFormErrors } from '@/lib/useFormErrors';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';
import {
  APPLICATION_ID_CONFIRM,
  applicationIdChanged,
  cleanCode,
  CODE_HINT,
  cleanNameEn,
  CODE_MAX,
  INTERNAL_NAME_HINT,
  isUnnamed,
  NAME_EN_MAX,
  NAME_MAX,
  NO_VATICAN_LINK,
  UNIT_CREATED,
  UNIT_SYNC_HINT,
  validateApplicationFields,
  validateUnit,
  VATICAN_LINK_HINT,
  VATICAN_LINKED_HINT,
  VATICAN_NAME_DEFAULT_HINT,
  VATICAN_NAME_MAX,
  vaticanLinkConfirm,
} from './rules';
import { ApplicationIdField } from './ApplicationIdField';
import { useAfterOrgChange } from './useAfterOrgChange';
import { useVaticanUnits, VaticanUnitSelect } from './VaticanUnitSelect';
import './org.css';

export function UnitDialog({ unit, units, vaticanId: startVaticanId = '', onClose, onSaved }) {
  const afterChange = useAfterOrgChange();
  const formId = useId();
  const confirm = useConfirm();
  const submitting = useRef(false);

  const [code, setCode] = useState(unit?.code ?? '');
  const [typedName, setTypedName] = useState(null);
  const linked = Boolean(unit?.vatican_id);
  const [vaticanId, setVaticanId] = useState(startVaticanId);
  const vatican = useVaticanUnits(!linked);
  const vaticanChoices = (vatican.data ?? []).filter((choice) => !choice.used);
  const chosen = vaticanChoices.find((choice) => choice.vatican_id === vaticanId) ?? null;
  const vaticanName = unit?.vatican_name || chosen?.name || '';
  const savedName = unit && !isUnnamed(unit) ? unit.name : '';
  const name = typedName ?? (savedName || vaticanName);
  const [nameEn, setNameEn] = useState(unit?.name_en ?? '');
  const [applicationId, setApplicationId] = useState(unit && unit.application_id !== unit.id ? String(unit.application_id) : '');
  const [start] = useState({ code, nameEn, applicationId });

  const { errors, setErrors, clearErrors } = useFormErrors();
  const [formError, setFormError] = useState('');

  const mutation = useSaveMutation({
    mutationFn: (input) => (unit ? orgApi.updateUnit(unit.id, input) : orgApi.createUnit(input)),
    success: (result) => (unit ? result.message || 'היחידה נשמרה.' : UNIT_CREATED),
    reload: afterChange,
    onSaved: (result) => {
      onSaved(result.data.id, result.data);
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
    const internalName = name.trim() || vaticanName;
    const unitErrors = validateUnit({ code, name: internalName }, others, linked || Boolean(chosen));
    if (!unit && !chosen) {
      delete unitErrors.name;
      unitErrors.vatican_id = 'יש לבחור יחידה מתוך רשימת Vatican';
    }
    const found = { ...unitErrors, ...validateApplicationFields({ nameEn, applicationId, rowId: unit?.id }) };
    setErrors(found);
    if (Object.keys(found).length) return;
    if (unit && applicationIdChanged(applicationId, start.applicationId, unit.id) && !(await confirm(APPLICATION_ID_CONFIRM))) return;
    if (unit && chosen && !(await confirm(vaticanLinkConfirm(code.trim().toUpperCase(), chosen.name)))) return;
    mutation.mutate({
      code: code.trim().toUpperCase(),
      name: internalName,
      ...(chosen ? { vatican_id: chosen.vatican_id } : {}),
      name_en: nameEn.trim(),
      application_id: applicationId.trim(),
    });
  }

  return (
    <FormDialog
      dirty={code !== start.code || (typedName !== null && typedName !== savedName) || vaticanId !== startVaticanId || nameEn !== start.nameEn || applicationId !== start.applicationId}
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
            <VaticanUnitSelect
              value={vaticanId}
              loading={vatican.isPending}
              disabled={vatican.isError || vaticanChoices.length === 0}
              options={unit && vatican.isSuccess ? [NO_VATICAN_LINK, ...vaticanChoices] : vaticanChoices}
              {...a11y('vatican_id')}
              onChange={(value) => {
                setVaticanId(value);
                clearErrors('vatican_id', 'name');
              }}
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
          <Field label="שם באפליקציה (אות היחידה)" error={error('code')} hint={CODE_HINT}>
            <input
              className="input org-code"
              dir="ltr"
              style={{ textAlign: 'start' }}
              value={code}
              maxLength={CODE_MAX}
              autoComplete="off"
              placeholder="H"
              {...a11y('code')}
              onChange={(event) => {
                setCode(cleanCode(event.target.value));
                clearErrors('code');
              }}
            />
          </Field>
          <Field label="שם פנימי" error={error('name')} hint={vaticanName || !unit ? VATICAN_NAME_DEFAULT_HINT : undefined}>
            <input
              className="input"
              value={name}
              maxLength={vaticanName ? VATICAN_NAME_MAX : NAME_MAX}
              autoComplete="off"
              placeholder={vaticanName || 'למשל: כנף צפון'}
              {...a11y('name')}
              onChange={(event) => {
                setTypedName(event.target.value);
                clearErrors('name');
              }}
            />
          </Field>
        </div>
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
              onChange={(event) => {
                setNameEn(cleanNameEn(event.target.value));
                clearErrors('name_en');
              }}
            />
          </Field>
          <ApplicationIdField
            value={applicationId}
            onChange={(value) => {
              setApplicationId(value);
              clearErrors('application_id');
            }}
            rowId={unit?.id}
            noun="היחידה"
            error={error('application_id')}
            inputProps={a11y('application_id')}
          />
        </div>
        <p className="small muted" style={{ margin: 0, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
          {INTERNAL_NAME_HINT} {UNIT_SYNC_HINT}
        </p>
        <FormError>{formError}</FormError>
      </form>
    </FormDialog>
  );
}

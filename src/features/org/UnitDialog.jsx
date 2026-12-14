'use client';

import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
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
  cleanApplicationName,
  cleanCode,
  cleanNameEn,
  CODE_MAX,
  isUnnamed,
  NAME_EN_MAX,
  NAME_MAX,
  validateApplicationFields,
  validateUnit,
} from './rules';
import { ApplicationIdField } from './ApplicationIdField';
import { useAfterOrgChange } from './useAfterOrgChange';
import './org.css';

export function UnitDialog({ unit, units, onClose, onSaved }) {
  const afterChange = useAfterOrgChange();
  const formId = useId();
  const confirm = useConfirm();

  const [code, setCode] = useState(unit?.code ?? '');
  const [name, setName] = useState(unit && !isUnnamed(unit) ? unit.name : '');
  // A new unit is picked from Vatican's list (refreshed nightly); its name is Vatican's, never typed.
  const [vaticanId, setVaticanId] = useState('');
  const vatican = useQuery({ queryKey: ['org', 'vatican-units'], queryFn: ({ signal }) => orgApi.vaticanUnits(signal), enabled: !unit });
  const vaticanChoices = (vatican.data ?? []).filter((choice) => !choice.used);
  const chosen = vaticanChoices.find((choice) => choice.vatican_id === vaticanId) ?? null;
  const [nameEn, setNameEn] = useState(unit?.name_en ?? '');
  // Empty in the input means "the default": the row id, and the unit's letter.
  const [applicationId, setApplicationId] = useState(unit && unit.application_id !== unit.id ? String(unit.application_id) : '');
  const [start] = useState({ code, name, nameEn, applicationId });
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
    setFormError('');
    const others = units.filter((other) => other.id !== unit?.id);
    const unitErrors = validateUnit({ code, name: unit ? name : chosen?.name ?? '' }, others);
    // Vatican's name is not held to the typed-name characters: only whether one was picked (and its letter).
    if (!unit) {
      delete unitErrors.name;
      if (!chosen) unitErrors.vatican_id = 'יש לבחור יחידה מתוך רשימת Vatican';
    }
    const found = { ...unitErrors, ...validateApplicationFields({ nameEn, applicationName: '', applicationId }) };
    setErrors(found);
    if (Object.keys(found).length) return;
    if (unit && applicationIdChanged(applicationId, start.applicationId, unit.id) && !(await confirm(APPLICATION_ID_CONFIRM))) return;
    mutation.mutate({
      code: code.trim().toUpperCase(),
      // A new unit goes to the application under its Vatican name (the app's name rule: 40 characters, basic signs).
      ...(unit ? { name: name.trim() } : { vatican_id: chosen.vatican_id, application_name: cleanApplicationName(chosen.name).trim() }),
      name_en: nameEn.trim(),
      application_id: applicationId.trim(),
    });
  }

  return (
    <FormDialog
      dirty={code !== start.code || name !== start.name || vaticanId !== '' || nameEn !== start.nameEn || applicationId !== start.applicationId}
      title={unit ? `עריכת היחידה ${unit.code}` : 'יחידה חדשה'}
      onClose={onClose}
      busy={mutation.isPending}
      formId={formId}
    >
      <form id={formId} onSubmit={submit} noValidate style={{ display: 'grid', gap: 16 }}>
        {unit ? null : (
          <Field as="div" label="יחידה ב-Vatican" error={error('vatican_id')}>
            <SearchSelect
              value={vaticanId}
              disabled={vatican.isPending || vatican.isError || vaticanChoices.length === 0}
              placeholder={vatican.isPending ? 'טוען את רשימת היחידות…' : 'בחרו יחידה'}
              searchPlaceholder="חיפוש לפי שם יחידה"
              emptyText="לא נמצאו יחידות"
              options={vaticanChoices}
              optionValue={(choice) => choice.vatican_id}
              optionLabel={(choice) => choice.name}
              {...a11y('vatican_id')}
              onChange={setVaticanId}
            />
          </Field>
        )}
        {!unit && vatican.isError ? <FormError>{vatican.error?.message || 'לא ניתן לטעון את רשימת היחידות מ-Vatican.'}</FormError> : null}
        {!unit && vatican.isSuccess && vaticanChoices.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            {vatican.data.length === 0
              ? 'רשימת היחידות מ-Vatican עדיין ריקה. היא מתעדכנת כל לילה ב-00:00.'
              : 'כל היחידות מ-Vatican כבר קיימות במערכת.'}
          </p>
        ) : null}
        <div className="cols2">
          <Field label="אות היחידה" error={error('code')} hint={unit ? 'לא ניתנת לשינוי' : 'עד 3 אותיות באנגלית'}>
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
                maxLength={NAME_MAX}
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
              hint="ברירת המחדל: מזהה היחידה"
              error={error('application_id')}
              inputProps={a11y('application_id')}
            />
          )}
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
              onChange={(event) => setNameEn(cleanNameEn(event.target.value))}
            />
          </Field>
          {unit ? (
            <ApplicationIdField
              value={applicationId}
              onChange={setApplicationId}
              rowId={unit.id}
              hint="ברירת המחדל: מזהה היחידה"
              error={error('application_id')}
              inputProps={a11y('application_id')}
            />
          ) : null}
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          {unit ? 'שם היחידה נשאר במערכת הפנימית, והאות אינה ניתנת לשינוי. האפליקציה מזהה את היחידה לפי המזהה באפליקציה ומציגה את השם באפליקציה.' : 'לאפליקציה יישלחו רק המזהה והשם באפליקציה - כברירת מחדל מזהה היחידה והאות שלה. שם היחידה נשאר כאן, והאות אינה ניתנת לשינוי אחרי היצירה.'}
        </p>
        <FormError>{formError}</FormError>
      </form>
    </FormDialog>
  );
}

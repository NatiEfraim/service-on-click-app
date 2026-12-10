'use client';

import { useId, useState } from 'react';
import { fieldErrors, FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { orgApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';
import {
  APPLICATION_ID_CONFIRM,
  applicationIdChanged,
  APPLICATION_NAME_MAX,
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
  const [nameEn, setNameEn] = useState(unit?.name_en ?? '');
  // Empty in the input means "the default": the row id, and the unit's letter.
  const [applicationId, setApplicationId] = useState(unit && unit.application_id !== unit.id ? String(unit.application_id) : '');
  const [applicationName, setApplicationName] = useState(unit && unit.application_name !== unit.code ? unit.application_name : '');
  const [start] = useState({ code, name, nameEn, applicationId, applicationName });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const mutation = useSaveMutation({
    mutationFn: (input) => (unit ? orgApi.updateUnit(unit.id, { ...input, code: unit.code }) : orgApi.createUnit(input)),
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
    const found = { ...validateUnit({ code, name }, others), ...validateApplicationFields({ nameEn, applicationName, applicationId }) };
    setErrors(found);
    if (Object.keys(found).length) return;
    if (unit && applicationIdChanged(applicationId, start.applicationId, unit.id) && !(await confirm(APPLICATION_ID_CONFIRM))) return;
    mutation.mutate({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      name_en: nameEn.trim(),
      application_id: applicationId.trim(),
      application_name: applicationName.trim(),
    });
  }

  return (
    <FormDialog
      dirty={code !== start.code || name !== start.name || nameEn !== start.nameEn || applicationId !== start.applicationId || applicationName !== start.applicationName}
      title={unit ? `עריכת היחידה ${unit.code}` : 'יחידה חדשה'}
      onClose={onClose}
      busy={mutation.isPending}
      formId={formId}
    >
      <form id={formId} onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
        <div className="cols2">
          <Field label="אות היחידה" error={error('code')}>
            <input
              className="input org-code"
              dir="ltr"
              style={{ textAlign: 'start' }}
              value={code}
              maxLength={CODE_MAX}
              readOnly={unit !== null}
              autoComplete="off"
              {...a11y('code')}
              onChange={(event) => setCode(cleanCode(event.target.value))}
            />
          </Field>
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
        </div>
        <div className="cols2">
          <ApplicationIdField
            value={applicationId}
            onChange={setApplicationId}
            rowId={unit?.id}
            hint="ברירת המחדל: מזהה היחידה"
            error={error('application_id')}
            inputProps={a11y('application_id')}
          />
          <Field label="שם באפליקציה (לא חובה)" error={error('application_name')} hint="ברירת המחדל: האות של היחידה">
            <input
              className="input"
              value={applicationName}
              maxLength={APPLICATION_NAME_MAX}
              autoComplete="off"
              placeholder={code || 'H'}
              {...a11y('application_name')}
              onChange={(event) => setApplicationName(cleanApplicationName(event.target.value))}
            />
          </Field>
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          {unit ? 'שם היחידה נשאר במערכת הפנימית, והאות אינה ניתנת לשינוי. האפליקציה מזהה את היחידה לפי המזהה באפליקציה ומציגה את השם באפליקציה.' : 'לאפליקציה יישלחו רק המזהה והשם באפליקציה - כברירת מחדל מזהה היחידה והאות שלה. שם היחידה נשאר כאן, והאות אינה ניתנת לשינוי אחרי היצירה.'}
        </p>
        <p className="small muted" style={{ margin: 0 }}>{APPLICATION_SYNC_HINT}</p>
        <FormError>{formError}</FormError>
      </form>
    </FormDialog>
  );
}

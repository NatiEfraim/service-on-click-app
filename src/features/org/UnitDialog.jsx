'use client';

import { useId, useState } from 'react';
import { fieldErrors, FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { orgApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import {
  cleanCode,
  cleanCodeNum,
  cleanNameEn,
  CODE_MAX,
  isUnnamed,
  NAME_EN_MAX,
  NAME_MAX,
  validateExportCodes,
  validateUnit,
} from './rules';
import { useAfterOrgChange } from './useAfterOrgChange';
import './org.css';

/**
 * Add or rename a unit. The letter is fixed once created (the mobile app relies on it); edits resend it.
 * The optional future-export fields (name_en, code_num) ride along; an empty code_num means "the row id".
 */
export function UnitDialog({ unit, units, onClose, onSaved }) {
  const afterChange = useAfterOrgChange();
  const formId = useId();

  const [code, setCode] = useState(unit?.code ?? '');
  const [name, setName] = useState(unit && !isUnnamed(unit) ? unit.name : '');
  const [nameEn, setNameEn] = useState(unit?.name_en ?? '');
  // the server answers with the id-default when none is set; an explicit value is shown, the default stays a placeholder
  const [codeNum, setCodeNum] = useState(unit && unit.code_num !== unit.id ? String(unit.code_num) : '');
  const [start] = useState({ code, name, nameEn, codeNum }); // the values the dialog opened with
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

  function submit(event) {
    event.preventDefault();
    setFormError('');
    const others = units.filter((other) => other.id !== unit?.id);
    const found = { ...validateUnit({ code, name }, others), ...validateExportCodes({ nameEn, codeNum }) };
    setErrors(found);
    if (Object.keys(found).length) return;
    // an empty export field clears the override on the server (code_num falls back to the id)
    mutation.mutate({ code: code.trim().toUpperCase(), name: name.trim(), name_en: nameEn.trim(), code_num: codeNum.trim() });
  }

  return (
    <FormDialog
      dirty={code !== start.code || name !== start.name || nameEn !== start.nameEn || codeNum !== start.codeNum}
      title={unit ? `עריכת היחידה ${unit.code}` : 'יחידה חדשה'}
      onClose={onClose}
      busy={mutation.isPending}
      formId={formId}
    >
      <form id={formId} onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
        <div className="cols2">
          <div>
            <Field label="אות (מוצגת באפליקציה)">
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
            {error('code')}
          </div>
          <div>
            <Field label="שם היחידה (פנימי)">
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
            {error('name')}
          </div>
        </div>
        <div className="cols2">
          <div>
            <Field label="שם באנגלית (לא חובה)">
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
            {error('name_en')}
          </div>
          <div>
            <Field label="קוד מספרי (לא חובה)">
              <input
                className="input"
                dir="ltr"
                style={{ textAlign: 'start' }}
                inputMode="numeric"
                value={codeNum}
                autoComplete="off"
                placeholder={unit ? String(unit.id) : ''}
                {...a11y('code_num')}
                onChange={(event) => setCodeNum(cleanCodeNum(event.target.value))}
              />
            </Field>
            {error('code_num')}
            <p className="small muted" style={{ margin: '4px 0 0' }}>ברירת המחדל: המזהה</p>
          </div>
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          {unit ? 'שינוי השם נשאר במערכת הפנימית. האות אינה ניתנת לשינוי, כי האפליקציה מזהה את היחידה לפיה.' : 'לאפליקציה תישלח רק האות. השם נשאר כאן, והאות לא ניתנת לשינוי אחרי היצירה.'}
        </p>
        <FormError>{formError}</FormError>
      </form>
    </FormDialog>
  );
}

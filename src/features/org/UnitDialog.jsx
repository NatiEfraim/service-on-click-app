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
  CODE_SYNC_HINT,
} from './rules';
import { useAfterOrgChange } from './useAfterOrgChange';
import './org.css';

export function UnitDialog({ unit, units, onClose, onSaved }) {
  const afterChange = useAfterOrgChange();
  const formId = useId();

  const [code, setCode] = useState(unit?.code ?? '');
  const [name, setName] = useState(unit && !isUnnamed(unit) ? unit.name : '');
  const [nameEn, setNameEn] = useState(unit?.name_en ?? '');
  const [codeNum, setCodeNum] = useState(unit && unit.code_num !== unit.id ? String(unit.code_num) : '');
  const [start] = useState({ code, name, nameEn, codeNum });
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
          <Field label="אות (מוצגת באפליקציה)" error={error('code')}>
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
          <Field label="קוד מספרי (לא חובה)" error={error('code_num')} hint="ברירת המחדל: המזהה">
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
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          {unit ? 'שינוי השם נשאר במערכת הפנימית. האות אינה ניתנת לשינוי, כי האפליקציה מזהה את היחידה לפיה.' : 'לאפליקציה תישלח רק האות. השם נשאר כאן, והאות לא ניתנת לשינוי אחרי היצירה.'}
        </p>
        <p className="small muted" style={{ margin: 0 }}>{CODE_SYNC_HINT}</p>
        <FormError>{formError}</FormError>
      </form>
    </FormDialog>
  );
}

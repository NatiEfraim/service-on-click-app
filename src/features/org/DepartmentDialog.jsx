'use client';

import { useId, useState } from 'react';
import { fieldErrors, FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { orgApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import {
  cleanCodeName,
  cleanCodeNum,
  cleanNameEn,
  CODE_NAME_MAX,
  NAME_EN_MAX,
  NAME_MAX,
  validateDepartment,
  validateExportCodes,
  CODE_SYNC_HINT,
  NAME_CODE_SYNC_HINT,
} from './rules';
import { useAfterOrgChange } from './useAfterOrgChange';

export function DepartmentDialog({ unit, department, onClose }) {
  const afterChange = useAfterOrgChange();
  const formId = useId();
  const shared = department?.is_shared ?? false;

  const [name, setName] = useState(department?.name ?? '');
  const [nameEn, setNameEn] = useState(department?.name_en ?? '');
  const [codeName, setCodeName] = useState(department?.code_name ?? '');
  const [codeNum, setCodeNum] = useState(department && department.code_num !== department.id ? String(department.code_num) : '');
  const [start] = useState({ name, nameEn, codeName, codeNum });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const mutation = useSaveMutation({
    mutationFn: (body) => (department ? orgApi.updateDepartment(department.id, body) : orgApi.createDepartment(unit.id, body)),
    success: (result) => result.message || 'המחלקה נשמרה.',
    reload: afterChange,
    onSaved: onClose,
    onFailed: (error) => setFormError(error.message || 'השמירה נכשלה.'),
    onHandled: onClose,
  });

  const { a11y, error } = fieldErrors(formId, errors);

  function submit(event) {
    event.preventDefault();
    setFormError('');
    const found = { ...validateExportCodes({ nameEn, codeName, codeNum }) };
    if (!shared) {
      const siblings = unit.departments.filter((other) => other.id !== department?.id).map((other) => other.name);
      const problem = validateDepartment(name, siblings);
      if (problem) found.name = problem;
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = { name_en: nameEn.trim(), code_name: codeName.trim(), code_num: codeNum.trim() };
    mutation.mutate(shared ? body : { ...body, name: name.trim() });
  }

  return (
    <FormDialog
      dirty={name !== start.name || nameEn !== start.nameEn || codeName !== start.codeName || codeNum !== start.codeNum}
      title={department ? 'עריכת מחלקה' : 'מחלקה חדשה'}
      onClose={onClose}
      busy={mutation.isPending}
      formId={formId}
    >
      <form id={formId} onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
        <Field label="שם המחלקה" error={error('name')}>
          <input
            className="input"
            value={name}
            maxLength={NAME_MAX}
            readOnly={shared}
            autoComplete="off"
            {...a11y('name')}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <div className="cols2">
          <Field label="שם באנגלית (לא חובה)" error={error('name_en')}>
            <input
              className="input"
              dir="ltr"
              style={{ textAlign: 'start' }}
              value={nameEn}
              maxLength={NAME_EN_MAX}
              autoComplete="off"
              placeholder="Logistics"
              {...a11y('name_en')}
              onChange={(event) => setNameEn(cleanNameEn(event.target.value))}
            />
          </Field>
          <Field label="קוד שם (לא חובה)" error={error('code_name')}>
            <input
              className="input"
              dir="ltr"
              style={{ textAlign: 'start' }}
              value={codeName}
              maxLength={CODE_NAME_MAX}
              autoComplete="off"
              placeholder="LOG"
              {...a11y('code_name')}
              onChange={(event) => setCodeName(cleanCodeName(event.target.value))}
            />
          </Field>
        </div>
        <div className="cols2">
          <Field label="קוד מספרי (לא חובה)" error={error('code_num')} hint="ברירת המחדל: המזהה">
            <input
              className="input"
              dir="ltr"
              style={{ textAlign: 'start' }}
              inputMode="numeric"
              value={codeNum}
              autoComplete="off"
              placeholder={department ? String(department.id) : ''}
              {...a11y('code_num')}
              onChange={(event) => setCodeNum(cleanCodeNum(event.target.value))}
            />
          </Field>
        </div>
        {shared ? (
          <p className="small muted" style={{ margin: 0 }}>מחלקה משותפת עם האפליקציה: השם העברי קבוע, והקוד המספרי ניתן לעריכה.</p>
        ) : null}
        <p className="small muted" style={{ margin: 0 }}>{shared ? CODE_SYNC_HINT : NAME_CODE_SYNC_HINT}</p>
        <FormError>{formError}</FormError>
      </form>
    </FormDialog>
  );
}

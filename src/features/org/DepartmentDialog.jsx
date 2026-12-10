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
  cleanNameEn,
  DEPARTMENT_NAME_STAYS_HINT,
  NAME_EN_MAX,
  NAME_MAX,
  validateApplicationFields,
  validateDepartment,
} from './rules';
import { ApplicationIdField } from './ApplicationIdField';
import { useAfterOrgChange } from './useAfterOrgChange';

export function DepartmentDialog({ unit, department, onClose }) {
  const afterChange = useAfterOrgChange();
  const formId = useId();
  const confirm = useConfirm();
  const shared = department?.is_shared ?? false;

  const [name, setName] = useState(department?.name ?? '');
  const [nameEn, setNameEn] = useState(department?.name_en ?? '');
  const [applicationName, setApplicationName] = useState(department?.application_name ?? '');
  const [applicationId, setApplicationId] = useState(department && department.application_id !== department.id ? String(department.application_id) : '');
  const [start] = useState({ name, nameEn, applicationName, applicationId });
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

  async function submit(event) {
    event.preventDefault();
    setFormError('');
    const found = { ...validateApplicationFields({ nameEn, applicationName, applicationId }) };
    if (!shared) {
      const siblings = unit.departments.filter((other) => other.id !== department?.id).map((other) => other.name);
      const problem = validateDepartment(name, siblings);
      if (problem) found.name = problem;
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    if (department && applicationIdChanged(applicationId, start.applicationId, department.id) && !(await confirm(APPLICATION_ID_CONFIRM))) return;
    const body = { name_en: nameEn.trim(), application_name: applicationName.trim(), application_id: applicationId.trim() };
    mutation.mutate(shared ? body : { ...body, name: name.trim() });
  }

  return (
    <FormDialog
      dirty={name !== start.name || nameEn !== start.nameEn || applicationName !== start.applicationName || applicationId !== start.applicationId}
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
          <Field
            label="שם באפליקציה"
            error={error('application_name')}
            hint={applicationName.trim() === '' ? 'עד שיוגדר שם, המחלקה נשלחת לאפליקציה ללא שם.' : undefined}
          >
            <input
              className="input"
              value={applicationName}
              maxLength={APPLICATION_NAME_MAX}
              autoComplete="off"
              placeholder="השם שיוצג באפליקציה"
              {...a11y('application_name')}
              onChange={(event) => setApplicationName(cleanApplicationName(event.target.value))}
            />
          </Field>
        </div>
        <div className="cols2">
          <ApplicationIdField
            value={applicationId}
            onChange={setApplicationId}
            rowId={department?.id}
            hint="ברירת המחדל: מזהה המחלקה"
            error={error('application_id')}
            inputProps={a11y('application_id')}
          />
        </div>
        {shared ? (
          <p className="small muted" style={{ margin: 0 }}>מחלקה משותפת עם האפליקציה: שם המחלקה קבוע; המזהה והשם באפליקציה ניתנים לעריכה.</p>
        ) : null}
        <p className="small muted" style={{ margin: 0 }}>{DEPARTMENT_NAME_STAYS_HINT}</p>
        <p className="small muted" style={{ margin: 0 }}>{APPLICATION_SYNC_HINT}</p>
        <FormError>{formError}</FormError>
      </form>
    </FormDialog>
  );
}

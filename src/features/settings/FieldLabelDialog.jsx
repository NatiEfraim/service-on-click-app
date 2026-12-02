'use client';

import { useState } from 'react';
import { FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { selectsApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { FIELD_NAME_MAX, fieldNameError } from './fieldRules';

export function FieldLabelDialog({ isSuper, field, others = [], reload, onClose }) {
  const [name, setName] = useState(field.label);
  const [error, setError] = useState('');
  const clean = name.trim();

  const save = useSaveMutation({
    mutationFn: (displayName) => selectsApi.saveFieldLabel(isSuper, field.id, displayName),
    success: (result) => result.message || 'שם השדה נשמר.',
    reload,
    onSaved: onClose,
    onFailed: (shown) => setError(shown.message || 'השמירה נכשלה.'),
    onHandled: onClose,
  });

  function submit() {
    const problem = fieldNameError(clean, others);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    save.mutate(clean);
  }

  return (
    <FormDialog
      title={`שינוי שם השדה "${field.label}"`}
      dirty={clean !== field.label && clean !== ''}
      busy={save.isPending}
      submitDisabled={clean === '' || clean === field.label}
      onClose={onClose}
      onSubmit={submit}
    >
      <Field label="שם השדה">
        <input
          className="input"
          value={name}
          maxLength={FIELD_NAME_MAX}
          autoFocus
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError('');
          }}
        />
      </Field>
      <p className="small muted" style={{ margin: 0 }}>
        השם מופיע לפונים בטופס פתיחת הקריאה ובצפייה בקריאה, ומשתנה אצלם מיד עם השמירה.
      </p>
      <FormError>{error}</FormError>
    </FormDialog>
  );
}

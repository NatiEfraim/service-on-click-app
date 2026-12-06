'use client';

import { useState } from 'react';
import { FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { Switch } from '@/components/ui/Switch';
import { selectsApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { FIELD_NAME_MAX, fieldNameError } from './fieldRules';

// A field's name and, where the screen knows it (field.required is set), whether the requester must fill it.
// One call saves both; is_required is sent only when it changed, so a rename alone posts what it always posted.
export function FieldLabelDialog({ isSuper, field, others = [], reload, onClose }) {
  const withRequired = typeof field.required === 'boolean';
  const canRename = field.canRename !== false;
  const canEditRequired = withRequired && field.canEditRequired !== false;
  const [name, setName] = useState(field.label);
  const [required, setRequired] = useState(Boolean(field.required));
  const [error, setError] = useState('');
  const clean = name.trim();
  const nameChanged = clean !== field.label;
  const requiredChanged = withRequired && required !== field.required;

  const save = useSaveMutation({
    mutationFn: ({ displayName, isRequired }) => selectsApi.saveFieldLabel(isSuper, field.id, displayName, isRequired),
    success: (result) => result.message || (requiredChanged && !nameChanged ? 'ההגדרה נשמרה.' : 'השדה נשמר.'),
    reload,
    onSaved: onClose,
    onFailed: (shown) => setError(shown.message || 'השמירה נכשלה.'),
    onHandled: onClose,
  });

  function submit() {
    const problem = nameChanged ? fieldNameError(clean, others) : clean === '' ? 'יש להזין שם שדה' : '';
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    save.mutate({ displayName: clean, isRequired: requiredChanged ? required : undefined });
  }

  return (
    <FormDialog
      title={withRequired ? `עריכת השדה "${field.label}"` : `שינוי שם השדה "${field.label}"`}
      dirty={(nameChanged && clean !== '') || requiredChanged}
      busy={save.isPending}
      submitDisabled={clean === '' || (!nameChanged && !requiredChanged)}
      onClose={onClose}
      onSubmit={submit}
    >
      <Field label="שם השדה">
        <input
          className="input"
          value={name}
          maxLength={FIELD_NAME_MAX}
          autoFocus={canRename}
          readOnly={!canRename}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError('');
          }}
        />
      </Field>
      <p className="small muted" style={{ margin: 0 }}>
        השם מופיע לפונים בטופס פתיחת הקריאה ובצפייה בקריאה, ומשתנה אצלם מיד עם השמירה.
      </p>
      {withRequired ? (
        <Switch
          status
          checked={required}
          disabled={!canEditRequired}
          onChange={(value) => {
            setRequired(value);
            if (error) setError('');
          }}
          hint={
            canEditRequired
              ? 'כשהשדה חובה, אי אפשר לשלוח את הטופס באתר בלי למלא אותו. באפליקציה בנייד הוא נשאר כפי שהוא.'
              : 'השדה שייך לאפליקציה בנייד, ולכן אי אפשר לשנות אם הוא חובה.'
          }
        >
          שדה חובה
        </Switch>
      ) : null}
      <FormError>{error}</FormError>
    </FormDialog>
  );
}

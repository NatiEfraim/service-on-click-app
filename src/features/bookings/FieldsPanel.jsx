'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FieldsGrid } from '@/components/booking/FieldsGrid';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/Feedback';
import { invalidateWork } from '@/lib/api/keys';
import { useFieldsDraft } from '@/lib/useFieldsDraft';
import { useSaveMutation } from '@/lib/useSaveMutation';

const FIELD_ERROR = /^(?:values|supplier_details)\.([^.]+)/;

export function splitFieldErrors(apiError) {
  const byField = {};
  for (const [key, messages] of Object.entries(apiError?.fieldErrors ?? {})) {
    const match = FIELD_ERROR.exec(key);
    if (match && messages[0]) byField[match[1]] = messages[0];
  }
  return { byField, message: Object.keys(byField).length ? '' : apiError?.message ?? '' };
}

export function FieldsPanel({ title, hint, fields, idPrefix, send, success, note, children }) {
  const client = useQueryClient();
  const draft = useFieldsDraft(fields);
  const [error, setError] = useState('');

  const save = useSaveMutation({
    mutationFn: send,
    success: (result) => result.data?.message || result.message || success,
    reload: () => invalidateWork(client),
    onSaved: draft.clear,
    onFailed: (failure) => {
      const { byField, message } = splitFieldErrors(failure);
      draft.setErrors(byField);
      setError(message);
    },
  });

  function edit(key, value) {
    draft.edit(key, value);
    setError('');
  }

  function submit() {
    setError('');
    if (!draft.isValid({ allowEmpty: true })) return;
    if (Object.keys(draft.changes).length) save.mutate(draft.changes);
    else setError('לא בוצע שינוי.');
  }

  return (
    <section className="panel">
      <header>
        <h2>{title}</h2>
        {hint ? <span className="hint">{hint}</span> : null}
      </header>
      <div className="body">
        {children}
        <FieldsGrid fields={fields} draft={draft} idPrefix={idPrefix} onEdit={edit} />
        {fields.some((field) => field.editable) ? (
          <div className="handler-save">
            <Button variant="primary" icon="check" loading={save.isPending} onClick={submit}>
              שמירה
            </Button>
            <span className="small muted">{note}</span>
            <FormError>{error}</FormError>
          </div>
        ) : null}
      </div>
    </section>
  );
}

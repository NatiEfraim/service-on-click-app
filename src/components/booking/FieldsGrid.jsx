'use client';

import { useState } from 'react';
import { FieldInput } from './FieldInput';

const spanOf = (field) => Math.min(Math.max(Number(field.span) || 1, 1), 4);

export function FieldsGrid({ fields, draft, idPrefix, onEdit = draft.edit }) {
  const [todayIso] = useState(() => new Date().toLocaleDateString('sv-SE'));

  return (
    <div className="handler-fields">
      {fields.map((field) => {
        const problem = draft.errors[field.key];
        return (
          <div key={field.key} className="field" style={{ gridColumn: `span ${spanOf(field)}` }}>
            <span>
              {field.label}
              {field.required && field.editable ? <span className="req" aria-hidden> *</span> : null}
            </span>
            {field.editable ? (
              <FieldInput
                id={`${idPrefix}-${field.key}`}
                typeName={field.typeName}
                value={draft.textOf(field)}
                onChange={(value) => onEdit(field.key, value)}
                label={field.label}
                invalid={Boolean(problem)}
                required={field.required}
                min={todayIso}
              />
            ) : (
              <div className="handler-value">{field.shown ?? '—'}</div>
            )}
            {problem ? <span className="err">{problem}</span> : null}
          </div>
        );
      })}
    </div>
  );
}

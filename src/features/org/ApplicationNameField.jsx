'use client';

import { Field } from '@/components/ui/Field';
import { APPLICATION_NAME_CHARACTERS_HINT, APPLICATION_NAME_MAX, cleanApplicationName } from './rules';

// The name the org file carries for a unit or a department. emptyHint: what the application shows when it is left empty.
export function ApplicationNameField({ value, onChange, placeholder, emptyHint, error, inputProps }) {
  return (
    <Field label="שם באפליקציה" error={error} hint={`${emptyHint} ${APPLICATION_NAME_CHARACTERS_HINT}`}>
      <input
        className="input"
        value={value}
        maxLength={APPLICATION_NAME_MAX}
        autoComplete="off"
        placeholder={placeholder}
        {...inputProps}
        onChange={(event) => onChange(cleanApplicationName(event.target.value))}
      />
    </Field>
  );
}

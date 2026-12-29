'use client';

import { Field } from '@/components/ui/Field';
import { APPLICATION_NAME_CHARACTERS_HINT, APPLICATION_NAME_MAX, cleanApplicationName, DEPARTMENT_APPLICATION_NAME_HINT } from './rules';

export function ApplicationNameField({ value, onChange, placeholder, error, inputProps }) {
  return (
    <Field label="שם באפליקציה" error={error} hint={`${DEPARTMENT_APPLICATION_NAME_HINT} ${APPLICATION_NAME_CHARACTERS_HINT}`}>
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

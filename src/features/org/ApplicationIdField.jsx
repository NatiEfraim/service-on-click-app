'use client';

import { Field } from '@/components/ui/Field';
import { cleanApplicationId } from './rules';

// The "מזהה באפליקציה" input shared by the unit and department dialogs. Empty means "the default: the row id".
export function ApplicationIdField({ value, onChange, rowId, hint, error, inputProps }) {
  return (
    <Field label="מזהה באפליקציה (לא חובה)" error={error} hint={hint}>
      <input
        className="input"
        dir="ltr"
        style={{ textAlign: 'start' }}
        inputMode="numeric"
        value={value}
        autoComplete="off"
        placeholder={rowId ? String(rowId) : ''}
        {...inputProps}
        onChange={(event) => onChange(cleanApplicationId(event.target.value))}
      />
    </Field>
  );
}

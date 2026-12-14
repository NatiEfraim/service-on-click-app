'use client';

import { Field } from '@/components/ui/Field';
import { APPLICATION_ID_NO_DEFAULT_HINT, cleanApplicationId, rowIdIsDefault } from './rules';

export function ApplicationIdField({ value, onChange, rowId, hint, error, inputProps }) {
  const hasDefault = rowIdIsDefault(rowId);
  return (
    <Field label={hasDefault ? 'מזהה באפליקציה (לא חובה)' : 'מזהה באפליקציה'} error={error} hint={hasDefault ? hint : APPLICATION_ID_NO_DEFAULT_HINT}>
      <input
        className="input"
        dir="ltr"
        style={{ textAlign: 'start' }}
        inputMode="numeric"
        value={value}
        autoComplete="off"
        placeholder={rowId && hasDefault ? String(rowId) : ''}
        {...inputProps}
        onChange={(event) => onChange(cleanApplicationId(event.target.value))}
      />
    </Field>
  );
}

'use client';

import { Field } from '@/components/ui/Field';
import { digitsOnly, ID_NUMBER_HINT, ID_NUMBER_LENGTH } from './newUser';

export function IdNumberField({ value, onChange, open, disabled = false, fromVatican = false, hint = open ? ID_NUMBER_HINT : undefined, a11y, error }) {
  return (
    <Field label={open ? 'תעודת זהות (רשות)' : 'תעודת זהות'} fromVatican={fromVatican} hint={hint} error={error}>
      <input className="input" value={value} disabled={!open || disabled} dir="rtl" inputMode="numeric"
        maxLength={ID_NUMBER_LENGTH} autoComplete="off"
        onChange={(event) => onChange(digitsOnly(event.target.value, ID_NUMBER_LENGTH))} {...a11y} />
    </Field>
  );
}

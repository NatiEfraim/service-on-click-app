'use client';

import { Field } from '@/components/ui/Field';
import { MOBILE_PHONE_HINT } from '@/lib/mobileSync';
import { digitsOnly, PHONE_LENGTH } from './newUser';

export function PhoneField({ value, onChange, label = 'טלפון נייד (רשות)', disabled = false, hint = MOBILE_PHONE_HINT, a11y, error }) {
  return (
    <div>
      <Field label={label}>
        <input
          className="input"
          type="tel"
          value={value}
          disabled={disabled}
          inputMode="numeric"
          maxLength={PHONE_LENGTH}
          autoComplete="off"
          onChange={(event) => onChange(digitsOnly(event.target.value, PHONE_LENGTH))}
          {...a11y}
        />
      </Field>
      <span className="small muted">{hint}</span>
      {error}
    </div>
  );
}

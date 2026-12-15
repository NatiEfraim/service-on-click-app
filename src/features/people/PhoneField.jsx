'use client';

import { Field } from '@/components/ui/Field';
import { MOBILE_PHONE_HINT } from '@/lib/mobileSync';
import { digitsOnly, PHONE_LENGTH } from './newUser';

/**
 * A person's phone: digits only, up to PHONE_LENGTH, with the mobile-sync hint under it. onChange gets the cleaned
 * digits. a11y and error come from fieldErrors() of the form (a11y('phone'), fieldError('phone')).
 */
export function PhoneField({ value, onChange, label = 'טלפון נייד (רשות)', readOnly = false, disabled = false, a11y, error }) {
  return (
    <div>
      <Field label={label}>
        <input
          className="input"
          type="tel"
          value={value}
          readOnly={readOnly}
          disabled={disabled}
          inputMode="numeric"
          maxLength={PHONE_LENGTH}
          autoComplete="off"
          onChange={(event) => onChange(digitsOnly(event.target.value, PHONE_LENGTH))}
          {...a11y}
        />
      </Field>
      <span className="small muted">{MOBILE_PHONE_HINT}</span>
      {error}
    </div>
  );
}

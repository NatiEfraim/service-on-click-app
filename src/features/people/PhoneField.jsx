'use client';

import { Field } from '@/components/ui/Field';
import { PhoneInput } from '@/components/ui/Phone';
import { MOBILE_PHONE_HINT } from '@/lib/mobileSync';

export function PhoneField({ value, onChange, label = 'טלפון נייד (רשות)', disabled = false, hint = MOBILE_PHONE_HINT, a11y, error }) {
  return (
    <div>
      <Field label={label}>
        <PhoneInput value={value} disabled={disabled} autoComplete="off" onChange={onChange} {...a11y} />
      </Field>
      <span className="small muted">{hint}</span>
      {error}
    </div>
  );
}

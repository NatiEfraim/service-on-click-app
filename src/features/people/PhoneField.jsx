'use client';

import { Field } from '@/components/ui/Field';
import { PhoneInput } from '@/components/ui/Phone';
import { MOBILE_PHONE_HINT } from '@/lib/mobileSync';

export function PhoneField({ value, onChange, disabled = false, fromVatican = false, hint = MOBILE_PHONE_HINT, a11y, error }) {
  return (
    <div>
      <Field label={fromVatican ? 'טלפון נייד' : 'טלפון נייד (רשות)'} fromVatican={fromVatican}>
        <PhoneInput value={value} disabled={disabled} autoComplete="off" onChange={onChange} {...a11y} />
      </Field>
      {fromVatican ? null : <span className="small muted">{hint}</span>}
      {error}
    </div>
  );
}

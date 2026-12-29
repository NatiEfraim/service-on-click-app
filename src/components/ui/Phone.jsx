'use client';

import { editPhone, fmtPhone, typedPhone } from '@/lib/phone';

export function PhoneText({ value }) {
  return <span className="ltr" style={{ whiteSpace: 'nowrap' }}>{fmtPhone(value) || '—'}</span>;
}

export function PhoneInput({ value, onChange, disabled, className = 'input', ...rest }) {
  function edit(event) {
    const input = event.target;
    const next = editPhone(input.value, input.selectionStart, { before: value, forward: event.nativeEvent.inputType === 'deleteContentForward' });
    if (input.value !== next.shown) {
      input.value = next.shown;
      input.setSelectionRange(next.caret, next.caret);
    }
    onChange(next.digits);
  }

  return <input {...rest} className={className} disabled={disabled} type="tel" inputMode="numeric" dir="ltr" maxLength={undefined} value={typedPhone(disabled ? fmtPhone(value) : value)} onChange={edit} />;
}

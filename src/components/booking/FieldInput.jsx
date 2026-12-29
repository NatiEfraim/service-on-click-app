'use client';

import { DatePicker } from '@/components/ui/DateRangePicker';
import { PhoneInput } from '@/components/ui/Phone';
import { Select } from '@/components/ui/Select';
import { TimePicker } from '@/components/ui/TimePicker';
import { fieldKind } from '@/lib/form-fields';

export function FieldInput({ id, typeName, value, onChange, label, invalid = false, required = false, disabled = false, min, options = [] }) {
  const { kind, inputType, ltr } = fieldKind(typeName);
  const common = { id, 'aria-label': label, 'aria-invalid': invalid || undefined, 'aria-required': required || undefined, disabled };

  if (inputType === 'date') return <DatePicker value={value ?? ''} onChange={(day) => onChange(day ?? '')} label={label} min={min} />;
  if (inputType === 'time') return <TimePicker value={value ?? ''} onChange={(time) => onChange(time ?? '')} label={label} invalid={invalid} disabled={disabled} />;
  if (inputType === 'tel') return <PhoneInput {...common} value={value} onChange={onChange} />;
  if (kind === 'select') {
    return (
      <Select {...common} value={value ?? ''} onChange={(event) => onChange(event.target.value)} all="בחירה…" options={options} optionLabel={(option) => option.name} />
    );
  }
  if (kind === 'textarea') return <textarea {...common} className="input" rows={3} value={value ?? ''} onChange={(event) => onChange(event.target.value)} />;
  return <input {...common} className="input" type={inputType} dir={ltr ? 'ltr' : undefined} value={value ?? ''} onChange={(event) => onChange(event.target.value)} />;
}

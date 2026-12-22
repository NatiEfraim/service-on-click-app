'use client';

import { Field } from '@/components/ui/Field';
import { Fold } from '@/components/ui/Fold';
import { Select } from '@/components/ui/Select';

export function DepartmentField({ value, chosen, departments, options, currentOutside, officer, disabled, onChange, a11y, error, label }) {
  const field = (
      <Field tour="department-field" label={label ?? (officer ? 'מחלקה (חובה, משותפת לרמ"ד תו"ב)' : 'מחלקה')}>
        <Select
          className="input"
          value={value}
          disabled={disabled}
          aria-required={departments.length > 0 ? 'true' : undefined}
          {...a11y}
          onChange={(event) => onChange(event.target.value)}
        >
          {departments.length === 0 && !currentOutside ? (
            <option value="">ללא מחלקה</option>
          ) : chosen === null ? (
            <option value="" disabled>
              יש לבחור מחלקה
            </option>
          ) : null}
          {currentOutside ? (
            <option value={currentOutside.id} disabled={officer}>
              {currentOutside.why ? `${currentOutside.name} (${currentOutside.why})` : currentOutside.name}
            </option>
          ) : null}
          {options.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </Select>
      </Field>
  );
  return error === undefined ? field : (
    <div className="dept-field">
      {field}
      <Fold show={Boolean(a11y?.['aria-invalid'])}>{error}</Fold>
    </div>
  );
}

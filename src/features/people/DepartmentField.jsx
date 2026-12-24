'use client';

import { Field } from '@/components/ui/Field';
import { Fold } from '@/components/ui/Fold';
import { Select } from '@/components/ui/Select';

/**
 * The user's department picker. `departments` is the unit's full list, `options` what may be chosen (see
 * departmentChoices); `currentOutside` shows the current department when it is not among them, disabled for an officer.
 * a11y and error come from fieldErrors() of the form; the error folds and fades in / out (Fold, like FormError).
 * allLabel: also offers "no department", in these words (else an empty value can only be chosen away from).
 * label: overrides the default label (e.g. inside a panel whose title already says what the department is for).
 */
export function DepartmentField({ value, chosen, departments, options, currentOutside, officer, disabled, onChange, a11y, error, label, allLabel }) {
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
          {allLabel ? (
            <option value="">{allLabel}</option>
          ) : departments.length === 0 && !currentOutside ? (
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
  // without an error slot it is a bare Field, so it sits in a grid exactly like the field it replaced
  return error === undefined ? field : (
    <div className="dept-field">
      {field}
      <Fold show={Boolean(a11y?.['aria-invalid'])}>{error}</Fold>
    </div>
  );
}

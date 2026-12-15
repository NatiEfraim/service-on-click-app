'use client';

import { Field } from '@/components/ui/Field';
import { APPLICATION_ID_NO_DEFAULT_HINT, cleanApplicationId, rowIdIsDefault } from './rules';

// noun: who owns the id, e.g. 'המחלקה' / 'היחידה'. An empty input falls back to that row's internal number.
export function ApplicationIdField({ value, onChange, rowId, noun, error, inputProps }) {
  const hasDefault = rowIdIsDefault(rowId);
  const hint = rowId
    ? `אם ריק, יילקח המספר הפנימי של ${noun} (${rowId})`
    : `אם ריק, יילקח המספר שהמערכת תיתן ל${noun.replace(/^ה/, '')}`;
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

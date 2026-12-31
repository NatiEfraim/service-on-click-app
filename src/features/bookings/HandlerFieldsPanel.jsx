'use client';

import { bookingsApi } from '@/lib/api/endpoints';
import { shownValue } from '@/lib/booking-values';
import { fieldKind, fieldRules } from '@/lib/form-fields';
import { fmtDate } from '@/lib/format';
import { FieldsPanel } from './FieldsPanel';

function handlerValueText(field) {
  const value = shownValue(field);
  if (value === null || value === undefined || value === '') return '—';
  return fieldKind(field.field_type?.name).inputType === 'date' ? fmtDate(String(value)) : String(value);
}

export const sortedHandlerFields = (fields) => [...(fields ?? [])].sort((a, b) => a.position - b.position || a.form_field_id - b.form_field_id);

export const handlerField = (field, { editable = Boolean(field.can_edit), required = Boolean(field.is_required) } = {}) => ({
  key: field.form_field_id,
  label: field.field_display_name,
  typeName: field.field_type?.name,
  value: field.value,
  span: field.col_span,
  editable,
  required,
  rules: fieldRules(field.validations),
  shown: handlerValueText(field),
});

export function HandlerFieldsPanel({ booking, title, hint }) {
  const fields = sortedHandlerFields(booking.handler_fields).map((field) => handlerField(field));

  if (!fields.length) return null;

  return (
    <FieldsPanel
      title={title}
      hint={hint}
      fields={fields}
      idPrefix="hf"
      send={(changed) => bookingsApi.updateValues(booking.uuid ?? booking.serial_number, { values: changed, version: booking.version, reason: null })}
      success="פרטי הטיפול עודכנו"
      note="נשמרים רק השדות ששונו; שלב הקריאה והמטפל אינם משתנים."
    />
  );
}

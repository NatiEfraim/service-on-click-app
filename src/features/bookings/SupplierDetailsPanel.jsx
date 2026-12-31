'use client';

import { Notice } from '@/components/ui/Feedback';
import { bookingsApi } from '@/lib/api/endpoints';
import { fmtDateTime } from '@/lib/format';
import { closedWithout, mustLabels, shownDetail, showsSupplierDetails, SUPPLIER_DETAILS, supplierFields } from '@/lib/supplier-details';
import { FieldsPanel } from './FieldsPanel';

function updatedText(details) {
  if (!details.updated_at) return '';
  return ` · עודכנו${details.updated_by ? ` על ידי ${details.updated_by}` : ''} ב-${fmtDateTime(details.updated_at)}`;
}

export function SupplierDetailsPanel({ booking }) {
  if (!showsSupplierDetails(booking)) return null;

  const details = booking.supplier_details;
  const missing = details.can_edit ? closedWithout(booking) : [];
  const fields = supplierFields(details).map((field, index) => ({ ...field, shown: field.value ? <bdi>{shownDetail(details.fields[index])}</bdi> : null }));

  return (
    <FieldsPanel
      title={SUPPLIER_DETAILS}
      hint={`${details.can_edit ? 'מוצגים למבקש באתר ולא עוברים לאפליקציה' : 'לצפייה בלבד, מפקד התחום ממלא אותם'}${updatedText(details)}`}
      fields={fields}
      idPrefix="sd"
      send={(changed) => bookingsApi.updateSupplierDetails(booking.uuid ?? booking.serial_number, changed)}
      success="הפרטים נשמרו"
      note={`${mustLabels(details).length ? 'מה שמסומן ב-* חובה לפני הסיום. ' : ''}אפשר לשמור גם רק חלק מהפרטים.`}
    >
      {missing.length ? <Notice tone="warn">הקריאה נסגרה בלי: {missing.join(', ')}. אפשר להשלים כאן.</Notice> : null}
    </FieldsPanel>
  );
}

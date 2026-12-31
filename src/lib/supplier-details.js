import { fieldRules } from './form-fields';
import { fmtPhone, isPhoneKey } from './phone';

const APPROVED = 3;
const COMPLETED = 5;

export const SUPPLIER_DETAILS = 'פרטים נוספים';

export const isClosing = (action) => Number(action?.status_id) === COMPLETED;

export const lacksSupplierDetails = (action) => (action?.missing_supplier_details ?? []).length > 0;

export const shownDetail = ({ label, value }) => (isPhoneKey(label) ? fmtPhone(value) : value);

export function supplierFields(details, { editable = Boolean(details?.can_edit), musts = true } = {}) {
  return (details?.fields ?? []).map((detail) => ({
    key: detail.name,
    label: detail.label,
    typeName: detail.kind,
    value: detail.value,
    editable,
    required: musts && Boolean(detail.is_required),
    rules: { ...fieldRules(null), required: `יש למלא ${detail.label} לפני סיום הקריאה`, max: detail.max_length },
  }));
}

export const mustLabels = (details) => (details?.fields ?? []).filter((detail) => detail.is_required).map((detail) => detail.label);

export const emptyMustLabels = (details) => (details?.fields ?? []).filter((detail) => detail.is_required && !detail.value).map((detail) => detail.label);

export function showsSupplierDetails(booking) {
  const fields = booking?.supplier_details?.fields ?? [];
  return fields.length > 0 && ([APPROVED, COMPLETED].includes(Number(booking.status_id)) || fields.some((detail) => detail.value));
}

export const closedWithout = (booking) => (Number(booking.status_id) === COMPLETED ? emptyMustLabels(booking.supplier_details) : []);

export const requesterWaitsForDetails = (details, statusId) => Array.isArray(details) && !details.length && Number(statusId) === APPROVED;

export function dialogHint(details, action) {
  const musts = mustLabels(details);
  if (isClosing(action)) return musts.length ? 'מה שמסומן ב-* חובה לפני הסיום. המבקש רואה את הפרטים באתר.' : 'לא חובה. המבקש רואה את הפרטים באתר.';
  return `אפשר למלא עכשיו או אחרי האישור${musts.length ? `. לפני הסיום חובה למלא: ${musts.join(', ')}` : ''}. המבקש רואה את הפרטים באתר.`;
}

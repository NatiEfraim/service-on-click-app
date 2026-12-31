import { SUPPLIER_DETAILS } from '@/lib/supplier-details';

export const TABS = [
  { id: 'form', label: 'מבנה הטופס' },
  { id: 'target', label: 'יעד טיפול' },
  { id: 'refs', label: 'הגדרות תפעול' },
  { id: 'dates', label: 'תאריכים חסומים' },
  { id: 'details', label: SUPPLIER_DETAILS },
  { id: 'barber', label: 'ימי מספרה' },
  { id: 'options', label: 'אפשרויות בחירה' },
  { id: 'statement', label: 'הצהרה' },
];

export const PREVIEW_MAX_CHIPS = 8;

export const toId = (raw) => {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : 0;
};

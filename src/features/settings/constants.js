export const TABS = [
  { id: 'form', label: 'מבנה הטופס' },
  { id: 'target', label: 'יעד טיפול' },
  { id: 'refs', label: 'הגדרות תפעול' },
  { id: 'dates', label: 'תאריכים חסומים' },
  { id: 'barber', label: 'ימי מספרה' },
  { id: 'options', label: 'אפשרויות בחירה' },
  { id: 'statement', label: 'הצהרה' },
];

export const PREVIEW_MAX_CHIPS = 8;

/** A route param as a positive integer id, or 0 when it is not one. */
export const toId = (raw) => {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : 0;
};

const ACTION_LABEL = {
  'booking.status_change': 'שינוי סטטוס קריאה',
  'booking.values.update': 'תיקון ערכי קריאה',
  'booking.create': 'פתיחת קריאה',
  'booking.handler_change': 'הקצאת מטפל',
  'person.lookup': 'איתור פרטים לפי ת"ז',
  'booking.canceled_by_restriction': 'ביטול קריאה עקב הגבלה',
  'booking.canceled_requester_inactive': 'ביטול קריאה: המבקש אינו פעיל',
  'booking.canceled_requester_moved': 'ביטול קריאה: המבקש עבר יחידה',
  'user.create': 'יצירת משתמש',
  'user.permissions.change': 'שינוי הרשאות',
  'user.department.change': 'שינוי מחלקה',
  'user.unit.change': 'שינוי יחידה של משתמש',
  'user.move': 'מעבר יחידה לפי Vatican',
  'user.retire': 'סימון משתמש כלא פעיל',
  'config.form_field.editable': 'שינוי עריכת שדה',
  'config.form_field.reorder': 'שינוי סדר שדות',
  'config.options.update': 'עדכון אפשרויות',
  'config.options.remove': 'הסרת אפשרויות',
  'config.sla_target.set': 'קביעת יעד טיפול',
  'config.sla_target.remove': 'הסרת יעד טיפול',
  'config.statement.update': 'עדכון הצהרה',
  'config.system_reference.update': 'עדכון הגדרות מערכת',
  'config.restriction_impact': 'בדיקת השפעת הגבלה',
  'config.view': 'צפייה בהגדרות',
  'org.unit.create': 'יצירת יחידה',
  'org.unit.update': 'עדכון יחידה',
  'org.department.create': 'יצירת מחלקה',
  'org.department.update': 'עדכון מחלקה',
  'report.export': 'ייצוא דו"ח',
  'sync.conflict.detected': 'זוהתה התנגשות סנכרון',
  'sync.conflict.resolve': 'יישוב התנגשות',
  'sync.conflict.auto_resolve': 'יישוב התנגשות אוטומטי',
  'sync.outbound.manual_retry': 'שליחה חוזרת ידנית',
  'sync.outbound.retry': 'שליחה חוזרת',
  'audit.modify': 'ניסיון שינוי ההיסטוריה',
};

export const actionLabel = (action) => ACTION_LABEL[action] ?? action;

export const ACTION_GROUPS = [
  { value: 'booking.', label: 'קריאות' },
  { value: 'user.', label: 'משתמשים והרשאות' },
  { value: 'config.', label: 'הגדרות תחום' },
  { value: 'org.', label: 'יחידות ומחלקות' },
  { value: 'sync.', label: 'סנכרון' },
  { value: 'report.', label: 'דו"חות' },
  { value: 'person.', label: 'איתור פרטים' },
];

export const RESULT = {
  success: { label: 'בוצע', tone: 'ok' },
  denied: { label: 'נדחה', tone: 'bad' },
  failed: { label: 'נכשל', tone: 'bad' },
};

const FIELD_LABEL = {
  status_id: 'סטטוס',
  parked_status_id: 'סטטוס מושהה',
  version: 'גרסה',
  unit_id: 'יחידה',
  department_id: 'מחלקה',
  is_deleted: 'לא פעיל',
  canceled_bookings: 'קריאות שבוטלו',
  released_bookings: 'קריאות שנשארו בלי מטפל',
  name: 'שם',
  value: 'ערך',
  permissions: 'הרשאות',
  roles: 'תפקידים',
  dates: 'תאריכים',
  minimum_advance_days: 'מינימום ימים מראש',
  hours: 'שעות',
  target_hours: 'יעד בשעות',
  is_editable: 'ניתן לעריכה',
  position: 'מיקום',
  vatican_id: 'מזהה ב-Vatican',
  vatican_name: 'יחידה ב-Vatican',
};
export const fieldLabel = (key) => FIELD_LABEL[key] ?? key;

export function changedFields(before, after) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  return keys
    .map((key) => ({ key, before: before?.[key], after: after?.[key] }))
    .filter((row) => JSON.stringify(row.before) !== JSON.stringify(row.after));
}

const ONE_SAVE_MS = 15_000;

export function mergeOneSave(rows) {
  const merged = [];
  for (const row of rows) {
    const newer = merged[merged.length - 1];
    const sameSave =
      newer &&
      !newer.mergedSave &&
      row.action === 'user.permissions.change' &&
      newer.action === row.action &&
      newer.result === row.result &&
      newer.actor_id === row.actor_id &&
      newer.entity_id === row.entity_id &&
      (newer.reason ?? '') === (row.reason ?? '') &&
      Math.abs(new Date(newer.occurred_at).getTime() - new Date(row.occurred_at).getTime()) <= ONE_SAVE_MS;
    if (sameSave) {
      merged[merged.length - 1] = { ...newer, mergedSave: true, before: { ...newer.before, ...row.before }, after: { ...row.after, ...newer.after } };
    } else {
      merged.push(row);
    }
  }
  return merged;
}

export const ENTITY_LABEL = {
  audit_log: 'היסטוריית השינויים',
  booking: 'קריאה',
  booking_type: 'תחום',
  department: 'מחלקה',
  form: 'טופס',
  form_field: 'שדה בטופס',
  report: 'דו"ח',
  settings: 'הגדרות',
  sla_target: 'יעד טיפול',
  sync_file: 'קובץ סנכרון',
  system_reference: 'הגדרת מערכת',
  unit: 'יחידה',
  user: 'משתמש',
};

export function listChange(change) {
  if (!Array.isArray(change.before) && !Array.isArray(change.after)) return null;
  const before = change.before ?? [];
  const after = change.after ?? [];
  return { removed: before.filter((item) => !after.includes(item)), added: after.filter((item) => !before.includes(item)) };
}

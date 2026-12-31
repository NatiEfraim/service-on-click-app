import { NO_RIGHTS } from '@/features/org/rankRoles';
import { settingLabel } from '@/lib/audit-sentence';

const ACTION_LABEL = {
  'booking.status_change': 'שינוי סטטוס קריאה',
  'booking.values.update': 'תיקון ערכי קריאה',
  'booking.create': 'פתיחת קריאה',
  'booking.handler_change': 'הקצאת מטפל',
  'person.lookup': 'איתור פרטים לפי ת"ז',
  'booking.canceled_by_restriction': 'ביטול קריאה עקב הגבלה',
  'booking.canceled_requester_inactive': 'ביטול קריאה: המבקש אינו פעיל',
  'booking.canceled_requester_moved': 'ביטול קריאה: המבקש עבר יחידה',
  'dashboard.view': 'צפייה במסך הראשי',
  'user.create': 'יצירת משתמש',
  'user.return': 'החזרת משתמש לפעילות',
  'user.details.change': 'עדכון פרטי משתמש',
  'user.view_as': 'תצוגה בתפקיד אחר',
  'user.permissions.change': 'שינוי הרשאות',
  'user.department.change': 'שינוי מחלקה',
  'user.unit.change': 'שינוי יחידה של משתמש',
  'user.move': 'מעבר יחידה לפי Vatican',
  'user.retire': 'סימון משתמש כלא פעיל',
  'config.field.rename': 'שינוי שם של שדה',
  'config.field.required': 'שינוי חובת מילוי של שדה',
  'config.attachments.required': 'שינוי חובת צירוף קבצים',
  'config.supplier_details.required': 'שינוי חובת מילוי של פרטים נוספים',
  'config.guidelines.upload': 'העלאת קובץ הנחיות',
  'config.form_template.upload': 'העלאת תבנית טופס',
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
  'org.unit.delete': 'מחיקת יחידה',
  'org.unit.booking_types': 'שינוי סוגי הקריאות של יחידה',
  'org.unit.people_by_rank': 'משיכת משתמשים עם הרשאות לפי דרגה',
  'org.department.create': 'יצירת מחלקה',
  'org.department.update': 'עדכון מחלקה',
  'org.department.booking_types': 'שינוי סוגי הקריאות של מחלקה',
  'report.export': 'ייצוא דו"ח',
  'sync.conflict.detected': 'זוהתה התנגשות סנכרון',
  'sync.conflict.resolve': 'יישוב התנגשות',
  'sync.conflict.auto_resolve': 'יישוב התנגשות אוטומטי',
  'sync.outbound.sent': 'שליחת קובץ לאפליקציה',
  'sync.outbound.failed': 'שליחת קובץ לאפליקציה נכשלה',
  'sync.outbound.blocked': 'שליחת קובץ לאפליקציה נחסמה',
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
  phone: 'טלפון',
  contact_phone: 'טלפון איש קשר',
  rank_id: 'מזהה דרגה',
  full_name: 'שם מלא',
  personal_number: 'מספר אישי',
  personal_id: 'תעודת זהות',
  role: 'תפקיד',
  role_label: 'שם התפקיד',
  types: 'תחומים',
  handler_name: 'גורם מטפל',
  internal_status_id: 'סטטוס באתר',
  external_status_id: 'סטטוס באפליקציה',
  resolution: 'הכרעה',
  is_deleted: 'לא פעיל',
  canceled_bookings: 'קריאות שבוטלו',
  released_bookings: 'קריאות שנשארו בלי מטפל',
  name: 'שם',
  name_en: 'שם באנגלית',
  code: 'אות היחידה',
  application_id: 'מזהה באפליקציה',
  application_name: 'שם באפליקציה',
  is_active: 'פעיל',
  value: 'ערך',
  permissions: 'הרשאות',
  roles: 'תפקידים',
  hours: 'שעות',
  target_hours: 'יעד בשעות',
  from_stage: 'מאיזו תחנה',
  to_stage: 'עד איזו תחנה',
  choice: 'בחירה בטופס',
  warn_ratio: 'התראה מוקדמת',
  with_details: 'עם פרטי הקריאה',
  file: 'שם הקובץ',
  key: 'מיקום הקובץ באחסון',
  rows: 'מספר קריאות',
  filters: 'סינון',
  is_editable: 'ניתן לעריכה',
  is_required: 'שדה חובה',
  requires_attachment: 'חובה לצרף קובץ',
  field_display_name: 'שם השדה',
  apply_to: 'למי ניתנו ההרשאות',
  groups: 'הרשאות לפי דרגה',
  booking_type_ids: 'סוגי קריאות',
  added_to_departments: 'מספר מחלקות שקיבלו אותם',
  removed_from_departments: 'מספר מחלקות שמהן הוסרו',
  original_name: 'שם הקובץ',
  position: 'מיקום',
  vatican_id: 'מזהה ב-Vatican',
  vatican_name: 'יחידה ב-Vatican',
};
export const fieldLabel = (key) => FIELD_LABEL[key] ?? settingLabel(key);

export const PULL_SCOPE = { new: 'רק מי שנכנס במשיכה', all: 'כל אנשי היחידה' };

export function rankGroupText({ ranks, department, roles }) {
  const given = roles.map((one) => `${one.role} (${one.booking_types.join(', ')})`);
  return `${ranks.join(', ')}: ${[...(given.length ? given : [NO_RIGHTS]), ...(department ? [`מחלקת ${department}`] : [])].join(', ')}`;
}

const withOwnValues = ({ values, ...rest }) => (values && typeof values === 'object' ? { ...rest, ...values } : { ...rest, values });

export function changedFields(before, after) {
  const was = withOwnValues(before ?? {});
  const now = withOwnValues(after ?? {});
  return [...new Set([...Object.keys(was), ...Object.keys(now)])]
    .map((key) => ({ key, before: was[key], after: now[key] }))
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

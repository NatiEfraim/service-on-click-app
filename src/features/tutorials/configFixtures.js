import { isTopicType } from '@/lib/topicTypes';

/*
 * Dummy configuration for the tutorials, in the shapes the real screens read: a service domain's settings (its route
 * managers, form fields and choices, attachments), the handling targets, units with departments, Vatican units and
 * ranks. Nothing is read from the server, so no tutorial depends on the user having opened a screen before.
 * Invented names only.
 */

const SUPER = '/bookings-super-admin-management';
const ADMIN = '/bookings-admin-management';

// one dummy person per route role, so every station on a domain card shows a name
const MANAGERS = [
  { full_name: 'יעל דמו', roles: ['admin'] },
  { full_name: 'עומר לדוגמה', roles: ['approver', 'transportation_control_officer', 'out_unit_food_control_officer', 'in_unit_food_control_officer'] },
  { full_name: 'שירה הדרכה', roles: ['vice_approver', 'ict_handler', 'interview_coordinator'] },
  { full_name: 'איתי תרגול', roles: ['admin_ict', 'admin_infosec', 'infosec_officer'] },
];

const field = (id, position, name, extra = {}) => ({
  id,
  position,
  parent_id: null,
  field_display_name: name,
  field_type_id: 1,
  is_required: false,
  editable: false,
  section: 'requester',
  col_span: 2,
  used_by: 0,
  can_rename: true,
  can_edit_required: true,
  ...extra,
});

// a topic domain's web form: a few text fields and one choice with its options
const FORM_FIELDS = [
  field(9301, 1, 'נושא הפנייה', { is_required: true, col_span: 4 }),
  field(9302, 2, 'סוג הבקשה', { field_type_id: 5, is_required: true }),
  field(9303, 3, 'פירוט', { col_span: 4 }),
  field(9304, 4, 'הערות הגורם המטפל', { section: 'handler', editable: true }),
];
const OPTIONS = [
  { id: 9401, form_field_id: 9302, parent_id: null, name: 'התקנה' },
  { id: 9402, form_field_id: 9302, parent_id: null, name: 'תקלה' },
  { id: 9403, form_field_id: 9302, parent_id: null, name: 'הרשאה' },
];

export function settingsOf(typeId) {
  const topic = isTopicType(typeId);
  return {
    open_count: 3,
    managers: MANAGERS,
    system_references: topic ? [] : [{ id: 9450, name: 'demo_hours', title: 'שעות פעילות', description: 'השעות שבהן התחום נותן שירות', is_exported: true, can_edit: false, value: { start_time: '08:00', end_time: '16:00' } }],
    can_edit_references: false,
    can_edit_restriction_dates: false,
    has_blocking_dates: false,
    form_fields: topic ? FORM_FIELDS : [],
    options: topic ? OPTIONS : [],
    sections: [],
    allows_attachments: true,
    attachments_required: false,
    can_edit_attachments_required: false,
    attachments_note: [],
  };
}

const RANKS = [
  ['טוראי', 12], ['רב"ט', 18], ['סמל', 25], ['סמ"ר', 31], ['רס"ל', 9], ['סגן', 7], ['סרן', 4],
].map(([name, users], index) => ({ id: 9500 + index, name, sap_id: String(100 + index), vatican_id: String(700 + index), application_id: 30 + index, users_count: users, is_active: true, is_exported: true }));

/** The world's configuration part: one unit (the user's own, with its real departments) and its domains. */
export function createConfigWorld({ unitId = null, unitName = '', departments = [], typeIds = [] } = {}) {
  const id = unitId ?? 9601;
  const unit = {
    id,
    name: unitName || 'יחידה לדוגמה',
    code: 'א',
    vatican_id: '8801',
    vatican_name: unitName || 'יחידה לדוגמה',
    application_id: 41,
    application_name: unitName || 'יחידה לדוגמה',
    is_exported: true,
    users: 120,
    booking_type_ids: typeIds,
    departments: departments.map((department, index) => ({ id: department.id, name: department.name, is_active: true, vatican_id: String(8900 + index), booking_type_ids: typeIds })),
  };
  return {
    units: [unit],
    vaticanUnits: [{ vatican_id: '8801', name: unit.name, used: true }, { vatican_id: '8802', name: 'יחידה חדשה לדוגמה', used: false }],
    targets: typeIds.map((typeId) => ({ booking_type_id: typeId, target_hours: 72, warn_ratio: 0.8 })),
  };
}

const ok = (data) => ({ status: 200, data: { data } });

/** A configuration request against the dummy world, or null when it is not one. Writes change the dummy world only. */
export function routeConfig(config, { verb, path, data }) {
  let m;
  if (verb === 'get') {
    if ((m = /^\/bookings-approver-management\/settings\/\d+\/(\d+)$/.exec(path))) return ok(settingsOf(Number(m[1])));
    if (path === `${ADMIN}/targets`) return ok(config.targets);
    if (/^\/bookings-(super-)?admin-management\/get-select-options\/\d+$/.test(path)) {
      const fieldId = Number(path.split('/').at(-1));
      return ok(OPTIONS.filter((option) => option.form_field_id === fieldId));
    }
    if (path === `${SUPER}/org`) return ok(config.units);
    if (path === `${SUPER}/org/vatican-units`) return ok(config.vaticanUnits);
    if (path === `${SUPER}/org/ranks`) return ok(RANKS);
    if ((m = /^\/bookings-super-admin-management\/org\/(units|departments)\/(\d+)\/booking-types$/.exec(path))) return ok(config.units[0].booking_type_ids);
    if (path === `${ADMIN}/users/ranks` || path === '/requester/ranks') return ok(RANKS.map(({ id, name }) => ({ id, name })));
    return null;
  }
  if (verb === 'put' && path === `${ADMIN}/targets`) {
    const body = typeof data === 'string' ? JSON.parse(data) : (data ?? {});
    const typeId = Number(body.booking_type_id);
    const next = { booking_type_id: typeId, target_hours: Number(body.target_hours) || 72, warn_ratio: body.warn_ratio ?? 0.8 };
    config.targets = [...config.targets.filter((item) => item.booking_type_id !== typeId), next];
    return { status: 200, data: { message: 'היעד עודכן (הדרכה, שום דבר לא נשמר).', data: next } };
  }
  return null;
}

import { TUTORIAL_ID_MARK } from '@/lib/tutorialMode';
import { createConfigWorld, routeConfig } from './configFixtures';
import { createAdminWorld, routeAdmin } from './adminFixtures';

/*
 * The dummy world a tutorial runs in: bookings, the requester catalog and form, and the answers the screens ask for.
 * routeRequest answers one request from it; writes change only this in-memory copy.
 */

export const tutorialUuid = (n) => `${TUTORIAL_ID_MARK}${String(n).padStart(12, '0')}`;

export const REQUEST_TYPE_ID = 9101;
export const FIELD = { personalNumber: 9201, fullName: 9202, rank: 9203, department: 9204, details: 9205 };

const HOUR = 36e5;
const ago = (hours) => new Date(Date.now() - hours * HOUR).toISOString();

const FALLBACK_LABELS = {
  2: 'ממתין לאישור מפקד התחום',
  5: 'הסתיים',
  7: 'בוטל',
  8: 'ממתין לקבצים מהלקוח',
  17: 'בטיפול הגורם המטפל',
  18: 'נדחה',
  19: 'ממתין לגורם חיצוני',
};

const APPROVER_ACTIONS = [
  { status_id: 17, label: 'אישור והעברה לגורם המטפל', direction: 'forward', comment_required: false },
  { status_id: 18, label: 'דחייה', direction: 'reject', comment_required: true },
];
const HANDLER_ACTIONS = [
  { status_id: 19, label: 'העבר לממתין לגורם חיצוני', direction: 'hold', comment_required: false },
  { status_id: 8, label: 'העבר לממתין לקבצים מהלקוח', direction: 'hold', comment_required: false },
  { status_id: 5, label: 'סיום קריאה', direction: 'forward', comment_required: false },
  { status_id: 7, label: 'ביטול קריאה', direction: 'reject', comment_required: true },
];
const step = (status_id, label, direction = 'forward', comment_required = false) => ({ status_id, label, direction, comment_required });
/**
 * The dummy card of the handling tutorial, per handling role (tutorials.js handlingRole): where the request stands and
 * the actions the real card offers that role there. NEXT: the actions once one was taken.
 */
export const HANDLING = {
  approver: { status: 2, stage: ['approver', 'מפקד תחום'], actions: APPROVER_ACTIONS },
  desk: { status: 1, stage: ['service_desk_queue', 'תור המוקד'], actions: [step(151, 'העבר לטיפול המוקד')] },
  interview: { status: 101, stage: ['interview_assignment', 'הקצאה לתחקיר'], actions: [step(102, 'נקבע מול המועמד')] },
  infosec: { status: 103, stage: ['interviewed', 'תוחקר'], actions: [step(104, 'ממתין לקבלת הכשר'), step(4, 'דחייה', 'reject', true)] },
  close: { status: 17, stage: ['realization', 'מימוש וסגירה'], actions: HANDLER_ACTIONS },
};
export const NEXT = {
  151: [step(5, 'סיום טיפול'), step(7, 'נסגרה ללא ביצוע', 'reject', true)],
  102: [step(103, 'תוחקר')],
};
const action = (base) => ({ required_fields: [], clears_fields: [], enabled: true, disabled_reason: null, ...base });

const PEOPLE = [
  ['נועה לוי', '0000001', 'מחשב נייד לעובד חדש', 50],
  ['אבי כהן', '0000002', 'הסעה לכנס ביום חמישי', 26],
  ['דנה מזרחי', '0000003', 'הסעה לאימון', 5],
];

/**
 * flow: 'approve' (bookings waiting for the user's decision) or 'close' (bookings in handling).
 * typeId / typeLabel / unitId: a real type and unit of the user, so the route and chips draw as usual.
 */
export function createTutorialDb({ flow = 'approve', typeId = 1, typeLabel = 'שירות', unitId = null, statusLabel = () => null, userName = 'משתמש', role = 'approver', ...adminOptions } = {}) {
  const label = (id) => statusLabel(id) ?? FALLBACK_LABELS[id] ?? '';
  const handling = flow === 'close' ? HANDLING.close : (HANDLING[role] ?? HANDLING.approver);
  const startStatus = handling.status;
  const bookings = PEOPLE.map(([name, personalId, title, hours], index) => ({
    uuid: tutorialUuid(index + 1),
    serial_number: 24001182 - index * 3,
    booking_type_id: typeId,
    booking_type_label: typeLabel,
    unit_id: unitId,
    owner_name: name,
    owner_personal_id: personalId,
    department_id: null,
    department_label: null,
    status_id: startStatus,
    status_label: label(startStatus),
    parked_status_id: null,
    stage: handling.stage[0],
    stage_label: handling.stage[1],
    stage_age_hours: hours,
    total_age_hours: hours + 4,
    target_hours: 72,
    overdue: false,
    status_source: 'web',
    version: 1,
    attachments_count: 0,
    opened_at: ago(hours + 4),
    status_changed_at: ago(hours),
    handler_uuid: null,
    handler_name: null,
    stage_due_at: null,
    sync_state: null,
    has_conflict: false,
    actions: handling.actions.map(action),
    title,
  }));
  // the requester home's own requests: one in handling, one waiting for the user, one done
  const sent = [
    { uuid: tutorialUuid(901), serial_number: 24001101, typeId: REQUEST_TYPE_ID, statusId: 2, created_at: ago(30) },
    { uuid: tutorialUuid(902), serial_number: 24001087, typeId: REQUEST_TYPE_ID + 1, statusId: 8, created_at: ago(80) },
    { uuid: tutorialUuid(903), serial_number: 24001040, typeId: REQUEST_TYPE_ID, statusId: 5, created_at: ago(300) },
  ];
  return { flow, label, bookings, sent, userName, nextSerial: 24001190, admin: createAdminWorld({ typeId, unitId, ...adminOptions }), config: createConfigWorld({ unitId, unitName: adminOptions.unitName, departments: adminOptions.departments, typeIds: adminOptions.typeIds?.length ? adminOptions.typeIds : [typeId] }) };
}

// the parts of the dummy world a step can change: kept per step, so going back restores that step's world exactly
const STATE_KEYS = ['bookings', 'sent', 'nextSerial', 'admin', 'config'];
export function snapshotDb(db) {
  return structuredClone(Object.fromEntries(STATE_KEYS.map((key) => [key, db[key]])));
}
export function restoreDb(db, snapshot) {
  Object.assign(db, structuredClone(snapshot));
}

function detailOf(db, booking) {
  return {
    ...booking,
    booking_owner: { full_name: booking.owner_name, personal_id: booking.owner_personal_id, phone: '' },
    vice_approver: null,
    booking_values: [{ field_name: 'details', field_display_name: 'פירוט', value: booking.title }],
    comments: [],
    attachments: [],
    history: [{ action_label: 'פתיחת קריאה', status_id: 1, status_label: db.label(1) || 'נפתחה', actor_name: booking.owner_name, actor_id: null, source: 'web', occurred_at: booking.opened_at, correlation_id: null }, ...(booking.log ?? [])],
    handler: null,
    can_assign_handler: false,
    can_take: false,
    progress: [],
    handler_fields: [],
    sync: { ext_status_id: null, ext_status_label: null, open_conflict: null },
    audit: null,
  };
}

const CLOSED = [4, 5, 6, 7, 11, 12, 13, 18, 105];

function changeStatus(db, uuid, body) {
  const booking = db.bookings.find((row) => row.uuid === uuid);
  if (!booking) return { status: 404, data: { message: 'הקריאה לא נמצאה.' } };
  const statusId = Number(body?.status_id);
  booking.status_id = statusId;
  booking.status_label = db.label(statusId);
  booking.version += 1;
  booking.status_changed_at = new Date().toISOString();
  booking.stage_age_hours = 0;
  booking.log = [...(booking.log ?? []), { action_label: 'שינוי סטטוס', status_id: statusId, status_label: booking.status_label, actor_name: 'את/ה (הדרכה)', actor_id: null, source: 'web', occurred_at: booking.status_changed_at, correlation_id: null }];
  if (CLOSED.includes(statusId)) {
    booking.stage = 'closed';
    booking.stage_label = 'סגורה';
    booking.actions = [];
  } else if (statusId === 17) {
    booking.stage = 'realization';
    booking.stage_label = 'מימוש וסגירה';
    booking.actions = [];
  } else if (NEXT[statusId]) {
    booking.actions = NEXT[statusId].map(action);
  } else {
    booking.actions = booking.actions.filter((item) => item.status_id !== statusId);
  }
  return { status: 200, data: { message: 'הקריאה עודכנה (הדרכה, שום דבר לא נשמר).', data: detailOf(db, booking) } };
}

const REQUESTER_CATALOG = {
  topics: [
    {
      name: 'tutorial',
      display_name: 'מחשוב ותקשוב',
      position: 1,
      groups: [
        // one type per group: a group of several starts folded (CategoryGroup) and would hide the type to click
        { id: 1, display_name: 'ציוד', position: 1, booking_types: [{ id: REQUEST_TYPE_ID, name: 'tutorial_equipment', display_name: 'ציוד מחשוב', description: 'מחשב, מסך, מקלדת ועכבר', position: 1 }] },
        { id: 2, display_name: 'תקשורת', position: 2, booking_types: [{ id: REQUEST_TYPE_ID + 1, name: 'tutorial_phone', display_name: 'טלפון', description: 'מכשיר חדש או תיקון', position: 1 }] },
      ],
    },
  ],
  domains: [],
};

const DEPARTMENTS = [
  { id: 1, name: 'מחלקת מחשוב' },
  { id: 2, name: 'מחלקת כוח אדם' },
  { id: 3, name: 'מחלקת לוגיסטיקה' },
];

const REQUESTER_FORM = {
  allows_attachments: true,
  attachments_required: false,
  data: [
    { id: FIELD.personalNumber, field_name: 'personal_number', field_display_name: 'מספר אישי', field_type: { name: 'text' }, position: 1, is_required: true, lookup_source: 'person' },
    { id: FIELD.fullName, field_name: 'full_name', field_display_name: 'שם מלא', field_type: { name: 'text' }, position: 2, is_required: true, autofill_key: 'full_name' },
    { id: FIELD.rank, field_name: 'rank_name', field_display_name: 'דרגה', field_type: { name: 'text' }, position: 3, is_required: false, autofill_key: 'rank' },
    { id: FIELD.department, field_name: 'department', field_display_name: 'מחלקה', field_type: { name: 'select' }, position: 4, is_required: true, options_source: 'unit_departments', autofill_key: 'department', options: DEPARTMENTS },
    { id: FIELD.details, field_name: 'details', field_display_name: 'פירוט הבקשה', field_type: { name: 'text_area' }, position: 5, is_required: false, col_span: 2 },
  ],
};

function myBookings(db) {
  return db.sent.map((row) => ({
    uuid: row.uuid,
    serial_number: row.serial_number,
    booking_type: { id: row.typeId ?? REQUEST_TYPE_ID, display_name: row.typeId === REQUEST_TYPE_ID + 1 ? 'טלפון' : 'ציוד מחשוב' },
    status: { id: row.statusId ?? 2, display_name: db.label(row.statusId ?? 2) },
    created_at: row.created_at,
    updated_at: row.created_at,
  }));
}

const ok = (data) => ({ status: 200, data });
const SESSION_PATHS = { '/bookings-approver-management/me': 'me', '/bookings-approver-management/catalog': 'catalog', '/user': 'user' };
// the dashboards are not part of any tour, but one can be started from them: empty answers in the shape they read
const DASHBOARDS = {
  '/bookings-admin-management/home': () => ({ domains: [], by_type_stage: {} }),
  '/bookings-approver-management/statistics': () => ({ totals: { total: 0, open: 0, closed: 0 }, booking_types: [] }),
  '/bookings-approver-management/bottlenecks': () => ({ pools: [], handlers: [] }),
  '/bookings-approver-management/dashboard/barber-booking': () => ({ dashboard: {} }),
  '/bookings-approver-management/domain-dashboard': (params) => ({
    booking_type_ids: String(params?.types ?? '').split(',').filter(Boolean).map(Number), window_days: Number(params?.days) || 30,
    stages: [], by_stage: {}, trend: [], oldest: [], target: null, last_activity: null,
    totals: { total: 0, open: 0, overdue: 0, stale: 0, needs_decision: 0 },
  }),
};
const page = (rows) => ok({ data: rows, meta: { total: rows.length, page: 1, last_page: 1, per_page: Math.max(rows.length, 20) } });

/** One request ({ method, url, params, data }) against the dummy world: { status, data }. Never touches the network. */
export function routeRequest(db, { method = 'get', url = '', params, data } = {}) {
  const verb = method.toLowerCase();
  const path = url.split('?')[0].replace(/^\/api/, '');
  let m;
  // who the user is stays real (db.session, the answers known on entry): never replaced by a dummy one
  const own = verb === 'get' ? SESSION_PATHS[path] : undefined;
  if (own && db.session?.[own] !== undefined) return ok({ data: db.session[own] });
  if (own && own !== 'user') return { status: 503, data: { message: 'לא זמין בהדרכה.' } };
  const configured = routeConfig(db.config, { verb, path, data });
  if (configured) return configured;
  const admin = routeAdmin(db, { verb, path, params: params ?? {}, data });
  if (admin) return admin;

  if (verb === 'get') {
    if (/\/bookings-approver-management\/overview$/.test(path)) {
      return ok({ data: { awaiting_me: { count: db.bookings.filter((row) => row.actions.length > 0).length } } });
    }
    if (/\/bookings-approver-management\/bookings$/.test(path)) return page(db.bookings.filter((row) => row.stage !== 'closed'));
    if ((m = /\/bookings-approver-management\/bookings\/([^/]+)$/.exec(path))) {
      const booking = db.bookings.find((row) => row.uuid === m[1] || String(row.serial_number) === m[1]);
      return booking ? ok({ data: detailOf(db, booking) }) : { status: 404, data: { message: 'הקריאה לא נמצאה.' } };
    }
    if (path === '/requester/catalog') return ok({ data: REQUESTER_CATALOG });
    if ((m = /^\/requester\/form\/(\d+)$/.exec(path))) return ok(REQUESTER_FORM);
    if (path === '/requester/person-lookup') {
      return ok({ data: { found: true, person: { full_name: 'נועה לוי', rank: 'סמ"ר', department: 'מחלקת מחשוב', unit_id: null } } });
    }
    if (path === '/requester/counters') {
      const count = (ids) => db.sent.filter((row) => ids.includes(row.statusId ?? 2)).length;
      return ok({ data: { open: count([1, 2, 3, 8, 9, 10, 14, 15, 17]), action: count([8]), handling: count([1, 2, 3, 9, 10, 14, 15, 17]), done: count([5, 105]) } });
    }
    if (path === '/user') return ok({ data: { name: db.userName, full_name: db.userName, roles: [] } });
    if (path === '/bookings/my-bookings') return ok({ data: myBookings(db) });
    if ((m = /^\/bookings\/([^/]+)$/.exec(path))) {
      const row = db.sent.find((item) => item.uuid === m[1]);
      return row ? ok({ data: { ...myBookings(db).find((item) => item.uuid === row.uuid), user: { full_name: db.userName, personal_id: '0000001', phone: '' }, booking_values: [{ field_name: 'details', field_display_name: 'פירוט הבקשה', value: 'מחשב נייד לעובד חדש' }], attachments: [], comments: [], history: [] } }) : { status: 404, data: { message: 'הקריאה לא נמצאה.' } };
    }
    if (DASHBOARDS[path]) return ok({ data: DASHBOARDS[path](params) });
    if (/\/sync\/files\/[^/]+$/.test(path)) return ok({ data: { records: [] } });
    // anything else a screen asks for while the tutorial runs: an empty answer
    return page([]);
  }

  // writes: applied to the dummy world only
  if ((m = /\/bookings-approver-management\/bookings\/([^/]+)\/status$/.exec(path))) {
    return changeStatus(db, m[1], typeof data === 'string' ? JSON.parse(data) : data);
  }
  if ((m = /^\/bookings\/(\d+)$/.exec(path))) {
    const serial = db.nextSerial++;
    const row = { uuid: tutorialUuid(1000 + db.sent.length), serial_number: serial, typeId: REQUEST_TYPE_ID, statusId: 2, created_at: new Date().toISOString() };
    db.sent.unshift(row);
    return ok({ data: { uuid: row.uuid, serial_number: serial, status_id: 2 } });
  }
  return ok({ message: 'בוצע (הדרכה, שום דבר לא נשמר).', data: null });
}

/** An axios adapter over routeRequest: answers after a short pause, as a server would, and never sends anything. */
export function createTutorialAdapter(db, { delay = 40 } = {}) {
  return (config) => {
    const answer = routeRequest(db, config);
    return new Promise((resolve, reject) => {
      globalThis.setTimeout(() => {
        const response = { data: answer.data, status: answer.status, statusText: answer.status === 200 ? 'OK' : 'Error', headers: {}, config, request: {} };
        if (answer.status >= 400) {
          const error = new Error(answer.data?.message ?? 'Error');
          error.isAxiosError = true;
          error.response = response;
          error.config = config;
          reject(error);
        } else resolve(response);
      }, delay);
    });
  };
}

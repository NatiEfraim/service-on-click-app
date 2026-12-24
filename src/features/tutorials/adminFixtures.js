import { TUTORIAL_ID_MARK } from '@/lib/tutorialMode';

/*
 * The dummy world of the management tutorials (round 2): people and their roles, the requests report, the change
 * history, the app sync, the digital hatch and the Vatican pulls. Invented names, obviously fake personal numbers
 * (00000xx) and no phones. routeAdmin answers one request, or returns null when it is not one of these screens'.
 *
 * Configuration (domain settings, targets, units, ranks) is dummy too: configFixtures.js.
 */

const SUPER = '/bookings-super-admin-management';
const ADMIN = '/bookings-admin-management';
const HOUR = 36e5;
const ago = (hours) => new Date(Date.now() - hours * HOUR).toISOString();
const uuid = (n) => `${TUTORIAL_ID_MARK}${String(n).padStart(12, '0')}`;


const NAMES = [
  ['יעל', 'דמו'],
  ['עומר', 'לדוגמה'],
  ['שירה', 'הדרכה'],
  ['איתי', 'תרגול'],
];

/**
 * typeId: a real type of the user (the roles are shown per type); unitId / unitName and departments ([{ id, name }] of
 * that unit, from the catalog): so the department pickers offer the real list.
 */
export function createAdminWorld({ typeId = 1, unitId = null, unitName = '', departments = [], newUserUnit = null, newUserDepartment = null, canOperateSync = false } = {}) {
  const department = (index) => (departments.length ? departments[index % departments.length] : null);
  const people = NAMES.map(([first, last], index) => ({
    uuid: uuid(500 + index),
    name: `${first} ${last}`,
    personal_number: `00000${11 + index}`,
    personal_id: null,
    phone: null,
    unit_id: unitId,
    unit_name: unitName,
    department_id: department(index)?.id ?? null,
    department_name: department(index)?.name ?? null,
    rank_id: null,
    rank_name: 'סמ"ר',
    is_rank_from_vatican: true,
    is_unit_from_vatican: true,
    is_exported_role: true,
    roles: [],
    permissions: index < 3 ? [{ name: `${index === 0 ? 'approver' : 'vice_approver'}_${typeId}` }] : [],
    unit_roles: [],
  }));
  return { typeId, unitId, unitName, departments, newUserUnit, newUserDepartment, canOperateSync, people, runs: {}, nextPerson: 520 };
}

const approverRow = (person) => ({
  uuid: person.uuid,
  full_name: person.name,
  personal_number: person.personal_number,
  unit_id: person.unit_id,
  unit_name: person.unit_name,
  department_id: person.department_id,
  department_name: person.department_name,
  phone: person.phone,
  is_exported_role: person.is_exported_role,
  unit_roles: person.unit_roles,
  permissions: person.permissions.map(({ name }) => {
    const [, role, type] = /^(.*)_(\d+)$/.exec(name);
    return { role, booking_type_id: Number(type) };
  }),
});

const matches = (person, identifier) => !identifier || person.name.includes(identifier) || person.personal_number.includes(identifier);

const reportRows = (bookings) =>
  bookings.map((row) => ({
    uuid: row.uuid,
    serial_number: row.serial_number,
    booking_type_label: row.booking_type_label,
    status_label: row.status_label,
    stage_label: row.stage_label,
    owner_name: row.owner_name,
    owner_personal_number: row.owner_personal_id,
    unit_name: null,
    created_at: row.opened_at,
    status_changed_at: row.status_changed_at,
  }));

const auditRows = (bookings) =>
  bookings.map((row, index) => ({
    id: 9000 + index,
    occurred_at: ago(2 + index * 5),
    actor_type: 'user',
    actor_name: NAMES[index % NAMES.length].join(' '),
    actor_id: null,
    action: 'booking.status_change',
    booking_serial: row.serial_number,
    booking_uuid: row.uuid,
    entity_type: 'booking',
    entity_id: row.serial_number,
    source: 'web',
    result: 'success',
    before: { status_id: 1 },
    after: { status_id: row.status_id },
    reason: null,
  }));

const syncOverview = (bookings, label, canOperate) => ({
  health: { export_enabled: true, pending_decisions: 2, blocked_files: 0, failed_files: 0, open_conflicts: 0, last_sent_at: ago(1) },
  files: [
    { id: 7001, kind: 'booking_status', file_name: 'booking_status_demo_1.json', state: 'sent', record_count: 14, attempts: 1, last_error: null, created_at: ago(1), completed_at: ago(1) },
    { id: 7002, kind: 'system_config', file_name: 'system_config_demo.json', state: 'sent', record_count: 3, attempts: 1, last_error: null, created_at: ago(6), completed_at: ago(6) },
  ],
  conflicts: [],
  pending_decisions: bookings.slice(0, 2).map((row, index) => ({ booking_serial: row.serial_number, booking_uuid: row.uuid, status_id: row.status_id, status_label: label(row.status_id), decided_at: ago(index + 0.2) })),
  can_operate: canOperate,
});

// what a users pull would do (SyncPreview), and what a finished one did (the history card)
export const PREVIEW_COUNTS = { created: 2, existing: 45, kept_with_role: 1, skipped: 0, deleted: 1, deleted_bookings: 3 };
const RUN_COUNTS = { units: { unchanged: 12, updated: 1 }, ranks: { unchanged: 30 }, users: { created: 2, updated: 5, unchanged: 40, deleted: 1 } };
let runCount = 0; // a run's id is never used twice, also after going back: the screen shows each id once

const ok = (data) => ({ status: 200, data });
const page = (rows) => ok({ data: rows, meta: { total: rows.length, page: 1, last_page: 1, per_page: Math.max(rows.length, 20) } });
const parse = (data) => {
  if (data && typeof data === 'object') return data;
  try {
    return JSON.parse(data ?? '{}');
  } catch {
    return {};
  }
};

/** One management-screen request against the dummy world, or null when it is not one of them. */
export function routeAdmin(db, { verb, path, params = {}, data }) {
  const world = db.admin;
  let m;
  if (verb === 'get') {
    if (path === `${ADMIN}/get-approvers`) return ok({ data: world.people.filter((person) => person.permissions.length && matches(person, params.identifier)).map(approverRow) });
    if (path === `${SUPER}/get-admins`) return ok({ data: [] });
    if (path === `${SUPER}/unit-roles/options`) return ok({ data: { units: [], booking_types: [], roles: [], department_required_roles: [] } });
    if (new RegExp(`^${SUPER}/users/[^/]+/unit-roles$`).test(path)) return ok({ data: { user: null, units: [] } });
    if (path === '/users/lookup-vatican') {
      const number = String(params.personal_number ?? '');
      return ok({ data: { personal_number: number, full_name: 'רועי חדש', first_name: 'רועי', surname: 'חדש', personal_id: null, phone: null, rank: 'סמל', department: world.newUserDepartment, system_unit: world.newUserUnit ? { in_system: true, ...world.newUserUnit } : null } });
    }
    if ((m = /^\/users(?:\/([^/]+))?$/.exec(path))) {
      const identifier = m[1] ? decodeURIComponent(m[1]) : '';
      return ok({ data: Number(params.page ?? 1) > 1 ? [] : world.people.filter((person) => matches(person, identifier)) });
    }
    if ((m = new RegExp(`^${ADMIN}/get-approver-permissions/(.+)$`).exec(path))) {
      const person = world.people.find((item) => item.uuid === m[1]);
      const held = new Set((person?.permissions ?? []).map(({ name }) => name));
      return ok({
        data: {
          permissions: [{ booking_type_id: world.typeId, is_approver: held.has(`approver_${world.typeId}`), is_vice_approver: held.has(`vice_approver_${world.typeId}`), is_user: true }],
          role_options: { approver: 3, vice_approver: 4 },
          user: { unit_id: person?.unit_id ?? null, department_id: person?.department_id ?? null },
        },
      });
    }
    if (new RegExp(`^${SUPER}/get-admin-permissions/`).test(path)) return ok({ data: { permissions: [], user: null } });
    // the filters are left out on purpose: a tour started from a filtered report keeps them, and an empty list has no steps
    if (path === `${ADMIN}/bookings-report`) return page(reportRows(db.bookings));
    if (path === `${SUPER}/audit`) return page(auditRows(db.bookings));
    if (path === `${SUPER}/audit/verify`) return ok({ data: { valid: true, checked: 1284 } });
    if (path === `${SUPER}/sync`) return ok({ data: syncOverview(db.bookings, db.label, world.canOperateSync) });
    if (path === `${SUPER}/vatican/sync-runs/active`) return ok({ data: [] });
    if ((m = new RegExp(`^${SUPER}/vatican/sync-runs/(.+)$`).exec(path))) {
      const id = decodeURIComponent(m[1]);
      return ok({ data: world.runs[id] ?? { id, status: 'completed', counts: {} } });
    }
    return null;
  }

  // writes: the dummy world only
  if (path === `${SUPER}/vatican/sync-users/preview`) return ok({ data: PREVIEW_COUNTS });
  if ((m = new RegExp(`^${SUPER}/vatican/sync-(units|ranks|users)$`).exec(path))) {
    const run = { id: `tutorial-${m[1]}-${++runCount}`, kind: m[1], status: 'completed', progress: 100, counts: RUN_COUNTS[m[1]] };
    world.runs[run.id] = run;
    return ok({ run });
  }
  if (path.startsWith(`${SUPER}/digital-hatch/`)) {
    return ok({ data: { channel: 'ftp', result: { built: { written: true, bookings: 3, users: 2, records: 4, units: 1, file: 'demo_tutorial.json' } } } });
  }
  if (path === `${SUPER}/sync/run`) return ok({ data: { enabled: true, busy: false } });
  if (verb === 'post' && path === '/users') {
    const body = parse(data);
    const unit = world.newUserUnit ?? { id: world.unitId, name: world.unitName };
    const person = { ...world.people[0], uuid: uuid(world.nextPerson++), name: body.full_name ?? 'משתמש חדש', personal_number: String(body.personal_number ?? ''), phone: body.phone ?? null, rank_name: 'סמל', unit_id: unit.id, unit_name: unit.name, department_id: body.department_id ?? null, department_name: body.department_id ? world.newUserDepartment : null, permissions: [] };
    world.people.push(person);
    return ok({ message: 'המשתמש נוצר (הדרכה, שום דבר לא נשמר).', data: { uuid: person.uuid, personal_number: person.personal_number } });
  }
  if ((m = new RegExp(`^${ADMIN}/users/([^/]+)/department$`).exec(path))) {
    const person = world.people.find((item) => item.uuid === m[1]);
    if (person) {
      person.department_id = parse(data).department_id ?? null;
      person.department_name = world.departments.find((item) => item.id === person.department_id)?.name ?? null;
    }
    return ok({ message: 'המחלקה עודכנה (הדרכה, שום דבר לא נשמר).' });
  }
  return null;
}

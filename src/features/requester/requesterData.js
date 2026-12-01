/**
 * Everything the regular-user home reads or sends, from the website API's requester endpoints:
 * GET /requester/catalog, GET /requester/form/{id}, GET /requester/person-lookup, GET /requester/counters,
 * POST /bookings/{id}, GET /bookings/my-bookings and GET /bookings/{uuid}.
 */

import { OPEN_STATUS_IDS, requesterApi } from '@/lib/api/endpoints';
import { routeFor, routePosition, withExternalParty, withThirdParty } from '@/features/bookings/route';
import { parsePermissionName } from '@/features/people/permissions';
import { fieldKind, fieldRules } from '@/lib/form-fields';
import { domainIconSrc, requesterIconSrc } from '@/lib/labels';
import { routeStageOf } from '@/lib/routeTypes';
import { topicStatusLabel } from '@/lib/topicTypes';
import { optionText, uploadAttachment, uploadAttachments } from '@/lib/booking-values';

/** Files a form accepts as attachments (POST /bookings/{id}: jpg, jpeg, png, gif, webp, pdf; up to 10, 10 MB each). */
export const ATTACH_ACCEPT = 'image/jpeg,image/png,image/gif,image/webp,application/pdf';
export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/**
 * GET /requester/catalog, shaped for the screens. The server already keeps only what the user may open
 * (the type's requester role and the user's unit). Request types are identified by their booking type id.
 * - topics: [{ id (server name), name, img, groups: [{ id, name, types: [{ id, key, name, description, img }] }] }]
 * - categories: each request type of the topics, then the plain domains, for "הקריאות שלי": [{ id, name, img, typeIds }]
 */
export async function fetchCatalog(signal) {
  const data = await requesterApi.catalog(signal);
  const byPosition = (a, b) => Number(a.position ?? 0) - Number(b.position ?? 0);
  const topics = [...(data?.topics ?? [])].sort(byPosition).map((topic) => ({
    id: topic.name,
    name: topic.display_name,
    img: requesterIconSrc(topic.name),
    groups: [...(topic.groups ?? [])].sort(byPosition).map((group) => ({
      id: group.id,
      name: group.display_name,
      types: [...(group.booking_types ?? [])].sort(byPosition).map((type) => ({
        id: type.id,
        key: type.name,
        name: type.display_name,
        description: type.description ?? '',
        img: domainIconSrc(type.id, type.name),
      })),
    })),
  }));
  const domains = [...(data?.domains ?? [])].sort(byPosition);
  const categories = [
    // every request type of a topic is a category of its own (not the topic as one), with the same id a domain gets
    // ("d<id>"), so the super admin's full domain list adds nothing twice and nothing appears, then vanishes
    ...topics.flatMap((topic) => topic.groups.flatMap((group) => group.types.map((type) => ({ id: `d${type.id}`, name: type.name, img: type.img, typeIds: [type.id] })))),
    ...domains.map((domain) => ({ id: `d${domain.id}`, name: domain.display_name, img: domainIconSrc(domain.id), typeIds: [domain.id] })),
  ];
  return { topics, categories };
}

/**
 * Every booking type the signed-in user has access to: all of them for the super admin, else the types they manage or
 * have a dashboard for, plus every type any of their permissions names ("infosec_officer_15", "approver_3", "user_20").
 * `me.managed_booking_types` alone misses roles the server does not count as managing (the officers of 15-25).
 */
export function accessibleBookingTypeIds(me, allTypeIds) {
  if (me?.is_super_admin) return [...allTypeIds];
  const ids = new Set([...(me?.managed_booking_types ?? []), ...(me?.dashboard_booking_types ?? [])].map(Number));
  for (const name of me?.permissions ?? []) {
    const parsed = parsePermissionName(String(name));
    if (parsed) ids.add(parsed.bookingTypeId);
  }
  return allTypeIds.filter((id) => ids.has(Number(id)));
}

/** Filter categories for the user’s own requests, including types missing from the permission-filtered catalogs. */
export function requestCategories(rows, catalogCategories = [], managedCategories = []) {
  const categories = new Map(managedCategories.map((category) => [category.id, category]));
  for (const category of catalogCategories) categories.set(category.id, category);
  for (const { bookingTypeId, typeName } of rows) {
    if (bookingTypeId == null || !typeName) continue;
    const id = 'd' + bookingTypeId;
    if (!categories.has(id)) {
      categories.set(id, { id, name: typeName, img: domainIconSrc(bookingTypeId), typeIds: [bookingTypeId] });
    }
  }
  return [...categories.values()].sort((a, b) => a.typeIds[0] - b.typeIds[0]);
}

/**
 * A requester file as the shared attachments panel takes it (features/bookings/Attachments, as the management side):
 * an image - by the server's type or its name - shows as a picture and opens in the viewer, so does a PDF; any other
 * file downloads.
 */
export function toAttachment(entry, index) {
  return uploadAttachment(entry, index);
}

/** The type with its topic and group, for the form's breadcrumb; null when the catalog does not offer it. */
export function findType(catalog, typeId) {
  for (const topic of catalog?.topics ?? []) {
    for (const group of topic.groups) {
      const type = group.types.find((candidate) => candidate.id === Number(typeId));
      if (type) return { topic, group, type };
    }
  }
  return null;
}

/**
 * A choice as the form uses it: a "type in a value" choice (isInput) asks for a value of its own type (inputType, as
 * lib/form-fields maps the server's type name); a list carries its sub-choices (children). `code` is the option's
 * stable code (`secret`, `career`…) for UI logic only - the option id is what is sent. An org-driven choice
 * (`options_source`) names the unit it belongs to (`unitName`), so the department list narrows to the chosen unit.
 */
function toChoice(raw) {
  const { inputType, ltr } = fieldKind(raw.field_type?.name);
  return {
    id: raw.id,
    name: raw.name ?? '',
    code: raw.code ?? null,
    unitName: raw.unit_name ?? null,
    isInput: Boolean(raw.is_input),
    inputType,
    ltr,
    children: (raw.children ?? []).map(toChoice),
  };
}

/** The chain of choices from the field's top level down to the one with this id ([] when none is chosen). */
export function choicePath(options, id) {
  if (id === undefined || id === null || id === '') return [];
  for (const option of options) {
    if (String(option.id) === String(id)) return [option];
    const below = choicePath(option.children, id);
    if (below.length) return [option, ...below];
  }
  return [];
}

/**
 * What the person lookup puts in one field, or null for "nothing to fill - the field stays the user's": a choice field
 * takes the option carrying the name the registry sent (the form posts option ids, so the id is the value), and a name
 * no list offers leaves the choice open; every other field takes the value as it came. The registry answers `null` for
 * a detail it does not hold.
 */
export function autofillValue(field, looked) {
  if (looked === null || looked === undefined || looked === '') return null;
  const text = String(looked);
  if (!field.options.length) return text;
  const match = field.options.find((option) => option.name === text);
  return match ? String(match.id) : null;
}

/** The field this one depends on and the choices (by name) that show it: `{ field, values }`, or null. */
function toDependsOn(raw) {
  if (!raw || typeof raw !== 'object' || !raw.field) return null;
  return { field: String(raw.field), values: Array.isArray(raw.values) ? raw.values.map(String) : [] };
}

/**
 * A field as the form draws it: its input (lib/form-fields), its rules (`rules`, from `validations`, with the server's
 * own messages), where it sits (`section`, `colSpan` on the form's 4-column grid), the person lookup it starts
 * (`lookupSource: "person"`) or is filled from (`autofillKey`; `autofillLocked` says whether what the lookup filled stays
 * as it is - the mobile phone may still be edited), a help line under it (`hint`), a link beside its label (`helpUrl`),
 * and the other field whose choice shows it (`dependsOn`).
 */
function toField(raw) {
  const { kind, inputType, ltr } = fieldKind(raw.field_type?.name);
  const rules = fieldRules(raw.validations);
  // a checkbox without options is a declaration to tick (פתיחת משתמש, העברת משתמש יחידה): sent as "1" when ticked
  const declaration = raw.field_type?.name === 'checkbox' && !(raw.options ?? []).length;
  // an org-driven choice (units, unit_departments): a dropdown although its field_type stays text - the chosen
  // option's id IS the display name, so posting the id (as every select does) stores the name as plain text
  const orgChoice = raw.options_source != null;
  return {
    id: raw.id,
    optionsSource: orgChoice ? String(raw.options_source) : null,
    fieldName: raw.field_name ?? '',
    label: raw.field_display_name ?? raw.field_name ?? '',
    kind: declaration ? 'declaration' : orgChoice ? 'select' : kind,
    inputType,
    ltr,
    required: Boolean(raw.is_required),
    rules,
    regex: rules.regex,
    section: raw.section ?? 'requester',
    colSpan: Math.min(Math.max(Number(raw.col_span) || 1, 1), 4),
    lookupSource: raw.lookup_source ?? null,
    autofillKey: raw.autofill_key ?? null,
    autofillLocked: raw.autofill_locked !== false,
    hint: typeof raw.hint === 'string' && raw.hint.trim() ? raw.hint.trim() : null,
    helpUrl: typeof raw.help_url === 'string' && raw.help_url.trim() ? raw.help_url.trim() : null,
    dependsOn: toDependsOn(raw.depends_on),
    options: (raw.options ?? []).map(toChoice),
    children: [...(raw.children ?? [])].sort((a, b) => a.position - b.position).map(toField),
  };
}

/**
 * What may be typed in a field, by its `field_name` (the forms of 14-25 share these names; the integration guide §5).
 * `digits` (with `max`), `letters` (no digits), `allow` (one character's pattern), `block` (characters to drop), `max`
 * (length), `ltr` (written left to right), `notBefore` / `notAfter: 'today'` (a date's earliest / latest day).
 * Characters outside the rule are dropped as they are typed.
 */
const COMPUTER_NAME = { allow: /[A-Za-z0-9-]/, ltr: true };
const INPUT_RULES = {
  // people (the clearance grant, פתיחת משתמש)
  personal_id: { digits: true, max: 9 },
  // the lookup key on the forms that have one: the server takes 5 to 9 digits
  personal_number: { digits: true, max: 9 },
  phone: { digits: true, max: 10 },
  commander_phone: { digits: true, max: 10 },
  first_name: { letters: true },
  last_name: { letters: true },
  department: { letters: true },
  branch: { letters: true },
  section: { letters: true },
  role: { letters: true },
  rank: { letters: true },
  commander_name: { letters: true },
  // the permission's receiver (folder, מנת"ה): the server takes 5-9 digits
  beneficiary: { digits: true, max: 9 },
  // removable media: the device's serial number
  serial: { allow: /[A-Za-z0-9-]/, max: 100, ltr: true },
  // folders: a path, a folder name (no character a folder name cannot hold), owners (personal numbers), a size in GB
  path: { ltr: true },
  folder_name: { block: /[\\/:*?"<>|]/g },
  owners: { allow: /[0-9,\s]/ },
  size: { digits: true },
  // ICT: the computer's name, the printer's address, the user's OUs
  computer_name: COMPUTER_NAME,
  printer_ip: { allow: /[0-9.]/, max: 15, ltr: true },
  ou_upper: { ltr: true },
  ou_lower: { ltr: true },
  // dates: an "until" is not in the past, an incident not in the future
  until: { notBefore: 'today' },
  incident_date: { notAfter: 'today' },
};

/** The typing rule of a field, or null. */
export const inputRuleOf = (fieldName) => INPUT_RULES[fieldName] ?? null;

/** Hebrew and English letters, spaces, and the marks names use (geresh, gershayim, quotes, hyphen, dot). */
const NOT_A_LETTER = /[^A-Za-z֐-׿\s'"\-.׳״]/g;

/** A typed value with what its rule does not allow removed (and cut to its length). */
export function cleanInput(rule, value) {
  if (!rule) return value;
  let text = String(value ?? '');
  if (rule.digits) text = text.replace(/\D/g, '');
  else if (rule.letters) text = text.replace(NOT_A_LETTER, '');
  else if (rule.allow) text = [...text].filter((char) => rule.allow.test(char)).join('');
  else if (rule.block) text = text.replace(rule.block, '');
  return rule.max ? text.slice(0, rule.max) : text;
}

/** Today as 'YYYY-MM-DD', in local time (a date rule's "today"). */
export function todayIso(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** What a field holds now, as the server compares it: a select by its chosen choice's name, the rest by the value. */
const heldValue = (field, values) => (field.kind === 'select' ? choicePath(field.options, values[field.id]).at(-1)?.name : values[field.id]);

/**
 * The fields to draw and send now, by the values chosen so far. A field that depends on another (`dependsOn`, the
 * server's `depends_on`: התקנת מדפסת's printer IP on "מדפסת מחוברת") is shown - and required, when the server marks it so -
 * only while the field it names holds one of the named choices (compared by the choice's name, as the server does), and
 * is never sent otherwise; a `depends_on` without named values (the department after the unit) shows the field once the
 * named field holds anything. A field whose parent is not on the form stays hidden, as the server would skip it.
 * An org-driven department list (`options_source: "unit_departments"`) is narrowed to the chosen unit's departments.
 * The same list when nothing depends on anything.
 */
export function shownFields(fields, values) {
  if (!fields.some((field) => field.dependsOn)) return fields;
  return fields
    .filter((field) => {
      if (!field.dependsOn) return true;
      const on = fields.find((other) => other.fieldName === field.dependsOn.field);
      if (!on) return false;
      const held = String(heldValue(on, values) ?? '');
      return field.dependsOn.values.length ? field.dependsOn.values.includes(held) : held !== '';
    })
    .map((field) => {
      if (field.optionsSource !== 'unit_departments' || !field.dependsOn) return field;
      const on = fields.find((other) => other.fieldName === field.dependsOn.field);
      const unit = on ? String(heldValue(on, values) ?? '') : '';
      return { ...field, options: field.options.filter((option) => option.unitName === unit) };
    });
}

/**
 * GET /requester/form/{id}: the fields in order (the server filters them to the user's unit), and whether the type
 * takes attachments (`allows_attachments`: false on the תקשוב types - never decided by the type id here). Upload
 * fields are left to the form's own attachments; the handler section (filled during the handling) is never sent.
 */
export async function fetchForm(typeId, signal) {
  const response = await requesterApi.form(typeId, signal);
  const fields = [...(response?.data ?? [])]
    .filter((raw) => !['file', 'image', 'hidden'].includes(raw.field_type?.name) && raw.section !== 'handler')
    .sort((a, b) => a.position - b.position)
    .map(toField);
  // only an explicit false closes the block, so an older server (which sends no flag) keeps files as before
  return { fields, allowsFiles: response?.allows_attachments !== false };
}

/**
 * Opens a request (POST /bookings/{id}, multipart): `values` maps field id → value (a select's value is its option id),
 * `typed` maps a choice field id → the value typed with its chosen "type in a value" choice (option_values), `files` are
 * the attachments. Returns the new booking; a 422 carries per-field messages (`values.<id>`, `option_values.<id>`, `files.<n>`).
 */
export async function submitRequest(typeId, values, files, typed = {}) {
  const body = new FormData();
  for (const [fieldId, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== '') body.append(`values[${fieldId}]`, value);
  }
  for (const [fieldId, value] of Object.entries(typed)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') body.append(`option_values[${fieldId}]`, value);
  }
  for (const file of files) body.append('files[]', file);
  return requesterApi.create(typeId, body);
}

/** The four home counters (GET /requester/counters): open, action (waits for the user), handling, done. */
export async function fetchCounters(signal) {
  return requesterApi.counters(signal);
}

/** GET /bookings/my-bookings page size and the page limit for request history. */
const PAGE_SIZE = 20;
const MAX_PAGES = 10;

/**
 * The user's requests from GET /bookings/my-bookings, newest first. The home panel reads every open request.
 */
export async function fetchMyRequests(signal, { openOnly = false } = {}) {
  // the API sends 20 a page with no paging meta: a short page is the last one
  const bookings = [];
  for (let page = 1; openOnly || page <= MAX_PAGES; page += 1) {
    const rows = (await requesterApi.myBookings(page, openOnly ? OPEN_STATUS_IDS : null, signal)).data ?? [];
    bookings.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return bookings.map((booking) => ({
    id: booking.uuid,
    typeName: booking.booking_type?.display_name ?? '',
    bookingTypeId: booking.booking_type?.id,
    serial: booking.serial_number,
    createdAt: booking.created_at,
    updatedAt: booking.updated_at,
    statusId: booking.status?.id,
    statusName: topicStatusLabel(booking.status?.id, booking.booking_type?.id) ?? booking.status?.display_name ?? '',
  }));
}

/**
 * One request in full, for the side panel, from GET /bookings/{uuid}.
 * Shape: statusId, statusName, statusMessage, stage ("שלב 2"), createdAt, updatedAt, viceApprover, handler (a route
 * type's assigned handler, by name), progress (a route type's progress bar, else null), requester {name, personalId,
 * phone}, values [{label, value, depth, section}], files [{name, url}], comments [{id, author, createdAt, text}].
 */
export async function fetchRequestDetails(row, signal) {
  const booking = await requesterApi.booking(row.id, signal);
  // booking_values is a tree (ShowBookingResource / BookingValueFormatterService): a field may hold sub-fields
  // (form_fields), chosen options (option_fields, each an ancestor chain down to the chosen one, which may carry a typed
  // value) or a plain value; upload fields hold their files. Flatten it into label/value rows, sub-fields indented;
  // each row keeps its section (the requester's details, or what the handlers filled during the route).
  const values = [];
  const attachments = Array.isArray(booking.attachments) ? booking.attachments : [];
  const legacyFiles = uploadAttachments(booking.booking_values);
  const walk = (item, depth, section) => {
    if (!item) return;
    const own = item.section ?? section;
    const label = item.field_display_name ?? item.field_name ?? '';
    if (Array.isArray(item.value) && item.value.some((entry) => entry?.type === 'file' || entry?.type === 'image')) {
      return;
    }
    if (item.form_fields?.length) {
      values.push({ label, value: null, depth, group: true, section: own });
      for (const child of item.form_fields) walk(child, depth + 1, own);
      return;
    }
    // the chosen option(s) by their display_name: one choice comes as an object, a multi-select as a list
    // (lib/booking-values optionText reads both, as the management side does)
    const chosen = optionText(item.option_fields);
    if (chosen) {
      values.push({ label, value: chosen, depth, section: own });
      return;
    }
    values.push({ label, value: item.value, depth, section: own });
  };
  for (const item of booking.booking_values ?? []) walk(item, 0, 'requester');

  return {
    statusId: booking.status?.id ?? row.statusId,
    statusName: topicStatusLabel(booking.status?.id ?? row.statusId, row.bookingTypeId) ?? booking.status?.display_name ?? row.statusName,
    statusMessage: booking.status?.additional_message ?? null,
    stage: booking.status?.stage ?? null,
    createdAt: booking.created_at ?? row.createdAt,
    updatedAt: booking.updated_at ?? null,
    viceApprover: booking.vice_approver?.user?.full_name ?? null,
    handler: booking.handler?.full_name ?? null,
    progress: Array.isArray(booking.progress) && booking.progress.length ? booking.progress : null,
    isCancelable: Boolean(booking.is_cancelable),
    requester: booking.user ? { name: booking.user.full_name ?? '', personalId: booking.user.personal_id ?? '', phone: booking.user.phone ?? '' } : null,
    values,
    // booking_values is the established source and still carries working URLs. The newer attachments URLs are a fallback.
    files: legacyFiles.length ? legacyFiles : attachments,
    comments: (booking.comments ?? []).map((comment) => ({
      id: comment.id,
      author: comment.user?.full_name || comment.user?.personal_id || '',
      createdAt: comment.created_at ?? '',
      text: comment.comment ?? '',
    })),
  };
}

/** The only status that waits for the requester (StatusBookingEnum::PENDING_FILE: "נדרשת השלמת קבצים מהלקוח"). */
const WAITING_FOR_USER = 8;
/** Completed (5), and the clearance granted (105: the successful end of the clearance grant's route). */
const COMPLETED_STATUS_IDS = [5, 105];

/**
 * Which home counter a request falls under: done, action (waits for the user), handling (open, with someone else),
 * or null (closed without completing: rejected or cancelled). "open" is action + handling.
 */
export function counterOf(row) {
  if (COMPLETED_STATUS_IDS.includes(row.statusId)) return 'done';
  if (row.statusId === WAITING_FOR_USER) return 'action';
  return OPEN_STATUS_IDS.includes(row.statusId) ? 'handling' : null;
}


/** A date from the requester endpoints as a local day: they send "d/m/Y" (day first); an ISO date also works. Null if unreadable. */
export function parseDay(value) {
  const text = String(value ?? '').trim();
  const dmy = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})/.exec(text);
  if (dmy) {
    const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    const date = new Date(year, Number(dmy[2]) - 1, Number(dmy[1]));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = text ? new Date(text) : null;
  return date && !Number.isNaN(date.getTime()) ? new Date(date.getFullYear(), date.getMonth(), date.getDate()) : null;
}

/** Whole days from a date until today (0 = today); null if the date cannot be read. */
export function daysSince(value, today = new Date()) {
  const day = parseDay(value);
  if (!day) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, Math.round((start - day) / 86_400_000));
}

/** "כבר 3 ימים" in Hebrew: today, a day, two days, N days. */
export function waitedLabel(days) {
  if (days === null || days === undefined) return '';
  if (days === 0) return 'מהיום';
  if (days === 1) return 'כבר יום';
  if (days === 2) return 'כבר יומיים';
  return `כבר ${days} ימים`;
}


/** The barber (BookingTypeEnum::BARBER_BOOKING) and the one domain whose route starts at the control officer (הובלות). */
const BARBER_TYPE_ID = 5;
const CONTROL_OFFICER_TYPE_IDS = [8, 10];
/** The statuses that end a request badly (StatusBookingEnum::isTerminal, without the successful ends). */
export const isRejectedRequest = (statusId) => [4, 12, 16, 18].includes(Number(statusId));

const TERMINAL_STATUS_IDS = [4, 5, 6, 7, 12, 13, 105];

/**
 * Who or what a request is waiting for: the same answer as the API's Workflow::stageOf, which the management screens get
 * from the server (the requester endpoints do not send it). A type with a route of its own has its steps as its stages
 * (lib/routeTypes); the barber waits for the barber until it answers, and its approval (11) ends the route; every other
 * domain goes received → (רמ"ד תו"ב for הובלות) → מש"ק תחום → מפקד תחום (or a supplier hold) → מימוש → closed.
 */
export function stageOf(statusId, bookingTypeId) {
  const routeStage = routeStageOf(statusId, bookingTypeId);
  if (routeStage) return routeStage;
  if (bookingTypeId === BARBER_TYPE_ID) return TERMINAL_STATUS_IDS.includes(statusId) || statusId === 11 ? 'closed' : 'barber';
  if (TERMINAL_STATUS_IDS.includes(statusId)) return 'closed';
  switch (statusId) {
    case 1:
      return CONTROL_OFFICER_TYPE_IDS.includes(bookingTypeId) ? 'control_officer' : 'vice_approver';
    case 14: case 17: case 18:
      return 'vice_approver';
    case 2: case 15: case 16:
      return 'approver';
    case 8:
      return 'supplier_files';
    case 9:
      return 'supplier_approval';
    case 10:
      return 'supplier_number';
    case 3:
      return 'realization';
    default:
      return 'closed';
  }
}

/** What routeFor needs to know of a domain (the management catalog, which a requester cannot read): the barber's and הובלות' statuses. */
const ROUTE_CATALOG = {
  booking_type_statuses: {
    [BARBER_TYPE_ID]: [1, 6, 11, 12, 13],
    ...Object.fromEntries(CONTROL_OFFICER_TYPE_IDS.map((id) => [id, [14, 17, 18]])),
  },
};

/**
 * A request's route, drawn exactly as the management screens draw it (features/bookings/route.js): the stations of its
 * domain, the station it is at, and how (here, hold, stopped, finished). A route type's own steps come from lib/routeTypes.
 */
export function requestRoute(statusId, bookingTypeId) {
  const booking = { booking_type_id: bookingTypeId, status_id: statusId, stage: stageOf(statusId, bookingTypeId) };
  const stations = routeFor(booking, ROUTE_CATALOG);
  // the same widening the management screens draw while a third party has the request
  // the same widening (a third party) and split (an external party) the management screens draw
  return { stage: booking.stage, ...withExternalParty(statusId, withThirdParty(statusId, { stations, ...routePosition(booking, stations) })) };
}

import { newKey } from '@/lib/id';
import { OPEN_STATUS_IDS, requesterApi } from '@/lib/api/endpoints';
import { routeFor, routePosition, withExternalParty, withThirdParty } from '@/features/bookings/route';
import { parsePermissionName } from '@/features/people/permissions';
import { fieldKind, fieldRules } from '@/lib/form-fields';
import { domainIconSrc, requesterIconSrc } from '@/lib/labels';
import { CLEARANCE_GRANT_TYPE_ID, routeStageOf } from '@/lib/routeTypes';
import { isTopicType, topicStatusLabel } from '@/lib/topicTypes';
import { normalize } from '@/lib/typeMatch';
import { optionText, uploadAttachment, uploadAttachments } from '@/lib/booking-values';

export const ATTACH_ACCEPT = 'image/jpeg,image/png,image/gif,image/webp,application/pdf';
export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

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
    ...topics.flatMap((topic) => topic.groups.flatMap((group) => group.types.map((type) => ({ id: `d${type.id}`, name: type.name, img: type.img, typeIds: [type.id] })))),
    ...domains.map((domain) => ({ id: `d${domain.id}`, name: domain.display_name, img: domainIconSrc(domain.id), typeIds: [domain.id] })),
  ];
  return { topics, categories };
}

export function accessibleBookingTypeIds(me, allTypeIds) {
  if (me?.is_super_admin) return [...allTypeIds];
  const ids = new Set([...(me?.managed_booking_types ?? []), ...(me?.dashboard_booking_types ?? [])].map(Number));
  for (const name of me?.permissions ?? []) {
    const parsed = parsePermissionName(String(name));
    if (parsed) ids.add(parsed.bookingTypeId);
  }
  return allTypeIds.filter((id) => ids.has(Number(id)));
}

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

export function toAttachment(entry, index) {
  return uploadAttachment(entry, index);
}

export function findType(catalog, typeId) {
  for (const topic of catalog?.topics ?? []) {
    for (const group of topic.groups) {
      const type = group.types.find((candidate) => candidate.id === Number(typeId));
      if (type) return { topic, group, type };
    }
  }
  return null;
}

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
 * The unit of the clearance grant: any unit Vatican knows, by the name Vatican gives it. The form keeps the name itself, so it is a
 * text field with a list to choose from, and a name that is not in the list (yet) still stands.
 */
export const VATICAN_UNITS = 'vatican_units';
/** Its department: one of the departments that unit has in this system, typed when it has none. */
export const VATICAN_DEPARTMENTS = 'vatican_unit_departments';

export function autofillValue(field, looked) {
  if (looked === null || looked === undefined || looked === '') return null;
  const text = String(looked);
  if (field.optionsSource === VATICAN_UNITS || (field.kind !== 'select' && !field.options.length)) return text;
  const match = field.options.find((option) => normalize(option.name) === normalize(text));
  return match ? String(match.id) : null;
}

/**
 * What the person the lookup found fills in: the values by field id, and which fields they lock. A field that follows another one (the
 * department its unit) is filled only together with it, from the choices it then has.
 */
export function fillFromPerson(allFields, values, person) {
  const filled = {};
  const fill = (fields) => {
    for (const field of fields) {
      const value = field.autofillKey ? autofillValue(field, person[field.autofillKey]) : null;
      if (value !== null) filled[field.id] = value;
    }
  };
  fill(allFields.filter((field) => !field.dependsOn));
  fill(shownFields(allFields, { ...values, ...filled }).filter((field) => field.dependsOn && parentOf(field, allFields)?.id in filled));
  return { values: filled, locked: allFields.filter((field) => field.id in filled && field.autofillLocked).map((field) => field.id) };
}

function toDependsOn(raw) {
  if (!raw || typeof raw !== 'object' || !raw.field) return null;
  return { field: String(raw.field), values: Array.isArray(raw.values) ? raw.values.map(String) : [] };
}

export function leafChoices(options, trail = []) {
  return options.flatMap((option) => (option.children.length
    ? leafChoices(option.children, [...trail, option.name])
    : [{ id: option.id, label: [...trail, option.name].join(' › ') }]));
}

const EXTRA_LOCKED_AUTOFILL = { [CLEARANCE_GRANT_TYPE_ID]: ['phone'] };

function toField(raw, typeId) {
  const { kind, inputType, ltr } = fieldKind(raw.field_type?.name);
  const rules = fieldRules(raw.validations);
  const declaration = raw.field_type?.name === 'checkbox' && !(raw.options ?? []).length;
  const orgChoice = raw.options_source != null;
  const plainMulti = kind === 'multi' && !isTopicType(typeId);
  return {
    id: raw.id,
    optionsSource: orgChoice ? String(raw.options_source) : null,
    fieldName: raw.field_name ?? '',
    label: raw.field_display_name ?? raw.field_name ?? '',
    kind: declaration ? 'declaration' : orgChoice ? (raw.options_source === VATICAN_UNITS ? 'text' : 'select') : plainMulti ? 'text' : kind,
    inputType,
    ltr,
    required: Boolean(raw.is_required),
    rules,
    regex: rules.regex,
    section: raw.section ?? 'requester',
    colSpan: Math.min(Math.max(Number(raw.col_span) || 1, 1), 4),
    lookupSource: raw.lookup_source ?? null,
    autofillKey: raw.autofill_key ?? null,
    autofillLocked: raw.autofill_locked !== false || Boolean(EXTRA_LOCKED_AUTOFILL[typeId]?.includes(raw.autofill_key)),
    hint: typeof raw.hint === 'string' && raw.hint.trim() ? raw.hint.trim() : null,
    helpUrl: typeof raw.help_url === 'string' && raw.help_url.trim() ? raw.help_url.trim() : null,
    dependsOn: toDependsOn(raw.depends_on),
    options: (raw.options ?? []).map(toChoice),
    children: [...(raw.children ?? [])].sort((a, b) => a.position - b.position).map((child) => toField(child, typeId)),
  };
}

export const formShape = (fields) => fields.map((field) => (field.autofillLocked ? `${field.id}` : `${field.id}?`)).join();

const COMPUTER_NAME = { allow: /[A-Za-z0-9.-]/, ltr: true };
const INPUT_RULES = {
  personal_id: { digits: true, max: 9 },
  personal_number: { digits: true, max: 9 },
  phone: { digits: true, max: 10 },
  commander_phone: { digits: true, max: 10 },
  first_name: { letters: true },
  last_name: { letters: true },
  department: { letters: true },
  section: { letters: true },
  role: { letters: true },
  rank: { letters: true },
  commander_name: { letters: true },
  beneficiary: { digits: true, max: 9 },
  serial: { allow: /[A-Za-z0-9-]/, max: 100, ltr: true },
  path: { ltr: true },
  folder_name: { block: /[\\/:*?"<>|]/g },
  owners: { allow: /[0-9,\s]/ },
  size: { digits: true },
  computer_name: COMPUTER_NAME,
  printer_ip: { allow: /[0-9.]/, max: 15, ltr: true },
  ou_upper: { ltr: true },
  ou_lower: { ltr: true },
  until: { notBefore: 'today' },
  incident_date: { notAfter: 'today' },
};

export const inputRuleOf = (fieldName) => INPUT_RULES[fieldName] ?? null;

const NOT_A_LETTER = /[^A-Za-z֐-׿\s'"\-.׳״]/g;

export function cleanInput(rule, value) {
  if (!rule) return value;
  let text = String(value ?? '');
  if (rule.digits) text = text.replace(/\D/g, '');
  else if (rule.letters) text = text.replace(NOT_A_LETTER, '');
  else if (rule.allow) text = [...text].filter((char) => rule.allow.test(char)).join('');
  else if (rule.block) text = text.replace(rule.block, '');
  return rule.max ? text.slice(0, rule.max) : text;
}

export function todayIso(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const heldValue = (field, values) => (field.kind === 'select' ? choicePath(field.options, values[field.id]).at(-1)?.name : values[field.id]);
const parentOf = (field, fields) => fields.find((other) => other.fieldName === field.dependsOn.field);

/**
 * The fields to show, each as the other answers make it: a field that depends on another appears with it, and a department offers only the
 * departments of the chosen unit. The clearance grant's department (VATICAN_DEPARTMENTS) keeps its place and waits there for the unit
 * (waitsFor: the unit's label); for a unit without departments it is a text field.
 */
export function shownFields(fields, values) {
  if (!fields.some((field) => field.dependsOn)) return fields;
  return fields
    .filter((field) => {
      if (!field.dependsOn) return true;
      const on = parentOf(field, fields);
      if (!on) return false;
      if (field.optionsSource === VATICAN_DEPARTMENTS) return true;
      const held = String(heldValue(on, values) ?? '');
      return field.dependsOn.values.length ? field.dependsOn.values.includes(held) : held !== '';
    })
    .map((field) => {
      if (!field.dependsOn || !['unit_departments', VATICAN_DEPARTMENTS].includes(field.optionsSource)) return field;
      const on = parentOf(field, fields);
      const unit = String(heldValue(on, values) ?? '').trim();
      const options = field.options.filter((option) => option.unitName === unit);
      return field.optionsSource === VATICAN_DEPARTMENTS
        ? { ...field, options, kind: options.length ? 'select' : 'text', waitsFor: unit ? null : on.label }
        : { ...field, options };
    });
}

export async function fetchForm(typeId, signal) {
  const response = await requesterApi.form(typeId, signal);
  const fields = [...(response?.data ?? [])]
    .filter((raw) => !['file', 'image', 'hidden'].includes(raw.field_type?.name) && raw.section !== 'handler')
    .sort((a, b) => a.position - b.position)
    .map((raw) => toField(raw, typeId));
  return {
    fields,
    allowsFiles: response?.allows_attachments !== false,
    attachmentsRequired: response?.attachments_required === true,
    attachmentsNote: Array.isArray(response?.attachments_note) ? response.attachments_note : [],
    attachmentsTemplateUrl: typeof response?.attachments_template_url === 'string' ? response.attachments_template_url : null,
  };
}

/** The unanswered submission: sending the same content again reuses its key, so the server makes one booking. */
let unanswered = null;

function requestKey(typeId, body) {
  const signature = JSON.stringify([typeId, [...body.entries()].map(([name, value]) => [name, typeof value === 'string' ? value : [value.name, value.size]])]);
  if (unanswered?.signature !== signature) unanswered = { signature, key: newKey() };
  return unanswered.key;
}

/**
 * order: the field ids as the form shows them. An object lists numeric keys by size, and a request is kept, and shown to whoever handles
 * it, in the order it was sent - so a field added to the form later would always come last.
 */
export async function submitRequest(typeId, values, files, typed = {}, order = Object.keys(values)) {
  const body = new FormData();
  for (const fieldId of order) {
    const value = values[fieldId];
    if (Array.isArray(value)) {
      for (const item of value) body.append(`values[${fieldId}][]`, item);
    } else if (value !== undefined && value !== null && value !== '') {
      body.append(`values[${fieldId}]`, value);
    }
  }
  for (const [fieldId, value] of Object.entries(typed)) {
    if (Object.hasOwn(values, fieldId) && values[fieldId] !== '' && values[fieldId] != null && value !== undefined && value !== null && String(value).trim() !== '') body.append(`option_values[${fieldId}]`, value);
  }
  for (const file of files) body.append('files[]', file);
  const booking = await requesterApi.create(typeId, body, requestKey(typeId, body));
  unanswered = null;
  return booking;
}

export async function fetchCounters(signal) {
  return requesterApi.counters(signal);
}

const PAGE_SIZE = 20;

export async function fetchMyRequests(signal, { openOnly = false } = {}) {
  const bookings = [];
  // every page: the panel's filters, sorting and counts work on the whole list
  for (let page = 1; ; page += 1) {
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

export async function fetchRequestDetails(row, signal) {
  const booking = await requesterApi.booking(row.id, signal);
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
    requester: booking.user
      ? { name: booking.user.full_name ?? '', personalNumber: booking.user.personal_number ?? '', personalId: booking.user.personal_id ?? '', phone: booking.user.phone ?? '' }
      : null,
    values,
    repeatFields: (booking.booking_values ?? [])
      .filter((item) => item.section !== 'handler')
      .map(({ form_field_id, field_name, value }) => ({ form_field_id, field_name, value })),
    files: legacyFiles.length ? legacyFiles : attachments,
    comments: (booking.comments ?? []).map((comment) => ({
      id: comment.id,
      author: comment.user?.full_name || comment.user?.personal_id || '',
      createdAt: comment.created_at ?? '',
      text: comment.comment ?? '',
    })),
  };
}

const WAITING_FOR_USER = 8;
const COMPLETED_STATUS_IDS = [5, 105];

export function counterOf(row) {
  if (COMPLETED_STATUS_IDS.includes(row.statusId)) return 'done';
  if (row.statusId === WAITING_FOR_USER) return 'action';
  return OPEN_STATUS_IDS.includes(row.statusId) ? 'handling' : null;
}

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

export function daysSince(value, today = new Date()) {
  const day = parseDay(value);
  if (!day) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, Math.round((start - day) / 86_400_000));
}

export function waitedLabel(days) {
  if (days === null || days === undefined) return '';
  if (days === 0) return 'מהיום';
  if (days === 1) return 'כבר יום';
  if (days === 2) return 'כבר יומיים';
  return `כבר ${days} ימים`;
}

const BARBER_TYPE_ID = 5;
const CONTROL_OFFICER_TYPE_IDS = [8, 10];
export const isRejectedRequest = (statusId) => [4, 12, 16, 18].includes(Number(statusId));

const TERMINAL_STATUS_IDS = [4, 5, 6, 7, 12, 13, 105];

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

const ROUTE_CATALOG = {
  booking_type_statuses: {
    [BARBER_TYPE_ID]: [1, 6, 11, 12, 13],
    ...Object.fromEntries(CONTROL_OFFICER_TYPE_IDS.map((id) => [id, [14, 17, 18]])),
  },
};

export function requestRoute(statusId, bookingTypeId) {
  const booking = { booking_type_id: bookingTypeId, status_id: statusId, stage: stageOf(statusId, bookingTypeId) };
  const stations = routeFor(booking, ROUTE_CATALOG);
  return { stage: booking.stage, ...withExternalParty(statusId, withThirdParty(statusId, { stations, ...routePosition(booking, stations) })) };
}

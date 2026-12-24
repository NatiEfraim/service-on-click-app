import { getData, getPage, http, send } from './client';
import { validateVaticanPerson } from './vatican';
import { topicBooking } from '@/lib/topicTypes';
import { isTutorialMode } from '@/lib/tutorialMode';

const APPROVER = '/bookings-approver-management';
const ADMIN = '/bookings-admin-management';
const SUPER = '/bookings-super-admin-management';

export const authApi = {
  async login(personalNumber) {
    const response = await http.post('/login', { personal_number: personalNumber });
    return response.data;
  },
  async loginWithToken(token) {
    const response = await http.post('/login', { token });
    return response.data;
  },
  async logout() {
    await http.post('/logout');
  },
};

export const CLOSED_STATUS_IDS = [4, 5, 6, 7, 11, 12, 13, 105];
export const OPEN_STATUS_IDS = [1, 2, 3, 8, 9, 10, 14, 15, 16, 17, 18, 101, 102, 103, 104, 151, 152];

export const requesterApi = {
  user: (signal) => getData('/user', undefined, signal),
  booking: (uuid, signal) => getData(`/bookings/${uuid}`, undefined, signal),
  catalog: (signal) => getData('/requester/catalog', undefined, signal),
  form: (bookingTypeId, signal) => getPage(`/requester/form/${bookingTypeId}`, undefined, signal),
  personLookup: (bookingTypeId, personalNumber, signal) => getData('/requester/person-lookup', { booking_type_id: bookingTypeId, personal_number: personalNumber }, signal),
  counters: (signal) => getData('/requester/counters', undefined, signal),
  ranks: (signal) => getData('/requester/ranks', undefined, signal),
  // attachments on a slow link: longer than the default, and the key lets a resend find the booking already made
  create: async (bookingTypeId, formData, idempotencyKey) =>
    (await http.post(`/bookings/${bookingTypeId}`, formData, { timeout: 120_000, headers: { 'Idempotency-Key': idempotencyKey } })).data?.data,
  myBookings: async (page, statusIds, signal, serialNumber = '') => {
    const response = await http.get('/bookings/my-bookings', { params: { page, status_id: statusIds?.length ? statusIds : undefined, serial_number: serialNumber || undefined }, signal });
    return response.data;
  },
};

export const startupApi = {
  me: (signal) => getData(`${APPROVER}/me`, undefined, signal),
  catalog: (signal) => getData(`${APPROVER}/catalog`, undefined, signal),
};

export const bookingsApi = {
  list: (params, signal) => getPage(`${APPROVER}/bookings`, params, signal).then((page) => ({ ...page, data: Array.isArray(page?.data) ? page.data.map(topicBooking) : page?.data })),
  get: (uuid, signal) => getData(`${APPROVER}/bookings/${uuid}`, undefined, signal).then(topicBooking),
  changeStatus: (uuid, body, idempotencyKey) =>
    send('post', `${APPROVER}/bookings/${uuid}/status`, body, { headers: { 'Idempotency-Key': idempotencyKey } }),
  updateValues: (uuid, body) =>
    send('put', `${APPROVER}/bookings/${uuid}/values`, body),
  setHandler: (uuid, body) =>
    send('put', `${APPROVER}/bookings/${uuid}/handler`, body),
  handlerCandidates: (uuid, signal) => getData(`${APPROVER}/bookings/${uuid}/handler-candidates`, undefined, signal),
  handlers: (signal, units) => getData(`${APPROVER}/handlers`, { units }, signal),
};

export const insightsApi = {
  // units: the chosen units, a comma list (lib/unitSelection.js); left out, everything the person may see
  overview: (signal, units) => getData(`${APPROVER}/overview`, { units }, signal),
  superiors: (signal, unit) => getData(`${APPROVER}/superiors`, { unit }, signal),
  statistics: (signal, units) => getData(`${APPROVER}/statistics`, { units }, signal),
  home: (signal, units) => getData(`${ADMIN}/home`, { units }, signal),
  barberDashboard: (signal) => getData(`${APPROVER}/dashboard/barber-booking`, undefined, signal),
  domainDashboard: (params, signal) => getData(`${APPROVER}/domain-dashboard`, params, signal),
  bottlenecks: (params, signal) => getData(`${APPROVER}/bottlenecks`, params, signal),
  targets: (signal) => getData(`${ADMIN}/targets`, undefined, signal),
  targetsView: (signal) => getData(`${APPROVER}/targets`, undefined, signal),
  setTarget: (body) =>
    send('put', `${ADMIN}/targets`, body),
};

export const settingsApi = {
  barberDays: (unitId, signal) => getData(`${APPROVER}/barber-bookings/dates`, { unit_id: unitId }, signal),
  barberDayBookings: (unitId, date, signal) => getData(`${APPROVER}/barber-bookings/order-bookings`, { date, unit_id: unitId }, signal),
  get: (unitId, bookingTypeId, signal, departmentId = null) =>
    getData(`${APPROVER}/settings/${unitId}/${bookingTypeId}`, departmentId ? { department_id: departmentId } : undefined, signal),
  restrictionImpact: (referenceId, dates) =>
    send('post', `${APPROVER}/settings/references/${referenceId}/impact`, { dates }),
  // always with the edited unit: without it the API takes the user's own
  saveSystemReferences: (unitId, bookingTypeId, details) =>
    send('put', `${APPROVER}/system-references`, { unit_id: unitId, booking_type_id: bookingTypeId, details_values: details }),

  saveOption: (isSuper, formFieldId, body) => send('put', `${isSuper ? SUPER : ADMIN}/update-option/${formFieldId}`, body),
  removeOption: (isSuper, formFieldId, optionId) =>
    send('delete', `${isSuper ? SUPER : ADMIN}/remove-option/${formFieldId}`, { option_id: optionId }),
  saveStatement: (unitId, bookingTypeId, body) =>
    send('put', `${SUPER}/update-statement/${unitId}/${bookingTypeId}`, body),
};

export const selectsApi = {
  options: (isSuper, formFieldId, signal) => getData(`${isSuper ? SUPER : ADMIN}/get-select-options/${formFieldId}`, undefined, signal),
  saveOption: (isSuper, formFieldId, body) => send('put', `${isSuper ? SUPER : ADMIN}/update-option/${formFieldId}`, body),
  removeOption: (isSuper, formFieldId, optionId) =>
    send('delete', `${isSuper ? SUPER : ADMIN}/remove-option/${formFieldId}`, { option_id: optionId }),
  saveFieldLabel: (isSuper, formFieldId, displayName, isRequired) =>
    send('put', `${isSuper ? SUPER : ADMIN}/update-field-label/${formFieldId}`, {
      field_display_name: displayName,
      ...(isRequired === undefined ? {} : { is_required: isRequired }),
    }),
  uploadGuidelines: (isSuper, file) => {
    const body = new FormData();
    body.append('file', file);
    return send('post', `${isSuper ? SUPER : ADMIN}/infosec-guidelines`, body);
  },
  saveAttachmentsRequired: (isSuper, bookingTypeId, isRequired) =>
    send('put', `${isSuper ? SUPER : ADMIN}/update-attachments/${bookingTypeId}`, { is_required: isRequired }),
  uploadFormTemplate: (isSuper, bookingTypeId, file) => {
    const body = new FormData();
    body.append('file', file);
    return send('post', `${isSuper ? SUPER : ADMIN}/form-template/${bookingTypeId}`, body);
  },
};

const usersPath = (identifier) => {
  const id = identifier.trim().replace(/\s+/g, ' ');
  return `/users${id ? `/${encodeURIComponent(id)}` : ''}`;
};
const pageParam = (page) => ({ page: page > 1 ? page : undefined });
const usersParams = (page, inactive) => ({ ...pageParam(page), inactive: inactive ? 1 : undefined });

export const peopleApi = {
  lookupVatican: async (personalNumber, signal) =>
    validateVaticanPerson(await getData('/users/lookup-vatican', { personal_number: personalNumber }, signal), personalNumber),
  users: async (identifier = '', page = 1, signal, { inactive = false } = {}) => getData(usersPath(identifier), usersParams(page, inactive), signal),
  usersPage: (identifier = '', page = 1, signal, { inactive = false, filters = {} } = {}) => getPage(usersPath(identifier), { ...usersParams(page, inactive), ...filters }, signal),
  createUser: (body) => send('post', '/users', body),
  approvers: (identifier = '', signal, page = 1, filters = {}) =>
    getData(`${ADMIN}/get-approvers`, { identifier: identifier.trim(), page: page > 1 ? page : undefined, ...filters }, signal),
  admins: (identifier = '', signal, page = 1, filters = {}) =>
    getData(`${SUPER}/get-admins`, { identifier: identifier.trim(), page: page > 1 ? page : undefined, ...filters }, signal),
  approverPermissions: (uuid, signal) => getData(`${ADMIN}/get-approver-permissions/${uuid}`, undefined, signal),
  adminPermissions: (uuid, signal) => getData(`${SUPER}/get-admin-permissions/${uuid}`, undefined, signal),
  assignApprover: (body) => send('post', `${ADMIN}/assign-approver-role`, body),
  assignAdmin: (body) => send('post', `${SUPER}/assign-admin-role`, body),
  setDepartment: (userUuid, departmentId) =>
    send('put', `${ADMIN}/users/${userUuid}/department`, { department_id: departmentId }),
  setDetails: (userUuid, body) => send('put', `${ADMIN}/users/${userUuid}/details`, body),
  ranks: (signal) => getData(`${ADMIN}/users/ranks`, undefined, signal),
  setUnit: (userUuid, unitId, departmentId) =>
    send('put', `${SUPER}/users/${userUuid}/unit`, { unit_id: unitId, department_id: departmentId }),
  unitRoleOptions: (signal) => getData(`${SUPER}/unit-roles/options`, undefined, signal),
  unitRoles: (uuid, signal) => getData(`${SUPER}/users/${uuid}/unit-roles`, undefined, signal),
  addUnitRoles: (uuid, body) => send('post', `${SUPER}/users/${uuid}/unit-roles`, body),
  updateUnitRoles: (uuid, unitId, body) => send('put', `${SUPER}/users/${uuid}/unit-roles/${unitId}`, body),
  removeUnitRoles: (uuid, unitId, reason) => send('delete', `${SUPER}/users/${uuid}/unit-roles/${unitId}`, { reason }),
};

export const orgApi = {
  list: (signal) => getData(`${SUPER}/org`, undefined, signal),
  vaticanUnits: (signal) => getData(`${SUPER}/org/vatican-units`, undefined, signal),
  ranks: (signal) => getData(`${SUPER}/org/ranks`, undefined, signal),
  createUnit: (body) => send('post', `${SUPER}/org/units`, body),
  updateUnit: (id, body) => send('put', `${SUPER}/org/units/${id}`, body),
  archiveUnit: (id) => send('delete', `${SUPER}/org/units/${id}`),
  createDepartment: (unitId, body) => send('post', `${SUPER}/org/units/${unitId}/departments`, body),
  updateDepartment: (id, body) => send('put', `${SUPER}/org/departments/${id}`, body),
  archiveDepartment: (id) => send('delete', `${SUPER}/org/departments/${id}`),
  unitBookingTypes: (unitId, signal) => getData(`${SUPER}/org/units/${unitId}/booking-types`, undefined, signal),
  syncUnitBookingTypes: (unitId, ids) => send('put', `${SUPER}/org/units/${unitId}/booking-types`, { booking_type_ids: ids }),
  departmentBookingTypes: (id, signal) => getData(`${SUPER}/org/departments/${id}/booking-types`, undefined, signal),
  syncDepartmentBookingTypes: (id, ids) => send('put', `${SUPER}/org/departments/${id}/booking-types`, { booking_type_ids: ids }),
  vaticanSync: {
    previewUsers: (unitId) => send('post', `${SUPER}/vatican/sync-users/preview`, unitId ? { unit_id: unitId } : {}, { timeout: VATICAN_SYNC_TIMEOUT }),
    units: () => send('post', `${SUPER}/vatican/sync-units`, undefined, { timeout: VATICAN_SYNC_TIMEOUT }),
    ranks: () => send('post', `${SUPER}/vatican/sync-ranks`, undefined, { timeout: VATICAN_SYNC_TIMEOUT }),
    users: (unitId) => send('post', `${SUPER}/vatican/sync-users`, unitId ? { unit_id: unitId } : {}, { timeout: VATICAN_SYNC_TIMEOUT }),
  },
};

const VATICAN_SYNC_TIMEOUT = 600_000;

export const auditApi = {
  list: (params, signal) => getPage(`${SUPER}/audit`, params, signal),
  verify: (signal) => getData(`${SUPER}/audit/verify`, undefined, signal),
};

export const bookingsReportApi = {
  list: (params, signal) => getPage(`${ADMIN}/bookings-report`, params, signal),
  /** The rows of the report with their form details, for printing (the browser saves the PDF). */
  async printable(filters) {
    if (isTutorialMode()) return { tutorial: true };
    return (await http.post(`${ADMIN}/bookings-report/export`, { ...filters, format: 'pdf' }, { timeout: 120_000 })).data;
  },
  async exportExcel(filters) {
    if (isTutorialMode()) return { blob: null, fileName: null, tutorial: true };
    const response = await http.post(`${ADMIN}/bookings-report/export`, filters, {
      responseType: 'blob',
      headers: { Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
      timeout: 120_000,
    });
    const disposition = response.headers['content-disposition'] ?? '';
    const fileName = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1] ?? `bookings_${Date.now()}.xlsx`;
    return { blob: response.data, fileName };
  },
};

const HATCH = `${SUPER}/digital-hatch`;
const hatchRun = async (path, body) => (await send('post', `${HATCH}/${path}`, { ...body, sync: 1 }, { validateStatus: (status) => (status >= 200 && status < 300) || status === 500 })).data;
export const hatchApi = {
  exportBookingStatus: (body) => hatchRun('export-booking-status', body),
  exportUsers: (body) => hatchRun('export-users', body),
  exportSystemReferences: (body) => hatchRun('export-system-references', body),
  exportOrg: (body) => hatchRun('export-org', body),
  // The camp forms whose options the super admin changed (2026-12-20)
  exportFormFields: (body) => hatchRun('export-form-fields', body),
  importBookingJson: (body) => hatchRun('import-booking-json', body),
  importApplicationLogJson: (body) => hatchRun('import-application-log-json', body),
  importFiles: (body) => hatchRun('import-files', body),
  upload: async (kind, files) => {
    const form = new FormData();
    form.append('kind', kind);
    files.forEach((file) => form.append('files[]', file));
    return (await send('post', `${HATCH}/upload`, form, { validateStatus: (status) => (status >= 200 && status < 300) || status === 500 })).data;
  },
};

export const syncApi = {
  overview: (signal) => getData(`${SUPER}/sync`, undefined, signal),
  file: (id, signal) => getData(`${SUPER}/sync/files/${id}`, undefined, signal),
  retry: (id) => send('post', `${SUPER}/sync/files/${id}/retry`),
  run: () => send('post', `${SUPER}/sync/run`),
  resolveConflict: (id, body) => send('post', `${SUPER}/sync/conflicts/${id}/resolve`, body),
};

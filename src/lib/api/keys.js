export const keys = {
  me: ['me'],
  catalog: ['catalog'],

  bookings: ['bookings'],
  bookingList: (params) => ['bookings', 'list', params],
  bookingDetail: (serial) => ['bookings', 'detail', serial],
  bookingSearch: (q) => ['bookings', 'search', q],
  handlerCandidates: (uuid) => ['bookings', 'handler-candidates', uuid],

  overview: ['overview'],
  superiors: (unitId = null) => ['superiors', unitId],
  statistics: ['statistics'],
  home: ['home'],
  domainDashboard: (params) => ['domain-dashboard', params],
  bottlenecks: (params) => ['bottlenecks', params],
  reports: (params) => ['reports', params],
  targets: ['targets'],

  settings: (unitId, bookingTypeId, departmentId = null) => ['settings', unitId, bookingTypeId, ...(departmentId ? [departmentId] : [])],
  settingsAll: ['settings'],
  selectFields: (unitId, bookingTypeId) => ['selects', 'fields', unitId, bookingTypeId],
  selectOptions: (formFieldId) => ['selects', 'options', formFieldId],
  selectsAll: ['selects'],

  users: (query, page) => ['users', query, page],
  usersAll: ['users'],
  person: (uuid) => ['users', 'person', uuid],
  userRanks: ['user-ranks'],
  requesterRanks: ['requester-ranks'],
  approvers: (query) => ['approvers', query],
  handlers: ['handlers'],
  approversAll: ['approvers'],
  roleHolders: ['approvers', 'role-holders'],
  admins: (query) => ['admins', query],
  permissions: (kind, uuid) => ['permissions', kind, uuid],
  permissionsAll: ['permissions'],

  org: ['org'],
  vaticanUnits: ['org', 'vatican-units'],
  ranks: ['org', 'ranks'],
  vaticanUnits: ['org', 'vatican-units'],
  orgBookingTypes: (kind, id) => ['org', 'booking-types', kind, id],
  audit: (params) => ['audit', 'list', params],
  auditAll: ['audit'],
  auditVerify: ['audit', 'verify'],
  sync: ['sync'],
  syncFile: (id) => ['sync', 'file', id],
};

export function invalidateWork(client) {
  return Promise.all([
    client.invalidateQueries({ queryKey: keys.bookings }),
    client.invalidateQueries({ queryKey: keys.overview }),
    client.invalidateQueries({ queryKey: keys.statistics }),
    client.invalidateQueries({ queryKey: keys.home }),
    client.invalidateQueries({ queryKey: ['domain-dashboard'] }),
    client.invalidateQueries({ queryKey: ['bottlenecks'] }),
    client.invalidateQueries({ queryKey: ['reports'] }),
    client.invalidateQueries({ queryKey: keys.sync }),
    client.invalidateQueries({ queryKey: keys.auditAll }),
  ]);
}

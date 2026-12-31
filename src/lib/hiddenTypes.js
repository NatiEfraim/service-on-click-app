export const HIDDEN_TYPE_IDS = [5];
const HIDDEN_STATUS_IDS = [11, 12, 13];

const TYPE_LISTS = ['commanded_booking_types', 'managed_booking_types', 'viewed_booking_types', 'dashboard_booking_types', 'report_booking_types', 'route_booking_types', 'route_owner_booking_types'];
const RIGHTS_OF_LIST = { dashboard_booking_types: ['dashboard.view'], commanded_booking_types: ['users.manage', 'targets.manage'], report_booking_types: ['reports.view'] };
const TYPE_PERMISSION = /^(.+)_(\d+)$/;

export const isHiddenType = (bookingTypeId) => HIDDEN_TYPE_IDS.includes(Number(bookingTypeId));
const isHiddenStatus = (statusId) => HIDDEN_STATUS_IDS.includes(Number(statusId));
const isShownRow = (row) => !isHiddenType(row.booking_type_id);

export function isHiddenPermission(name) {
  const match = TYPE_PERMISSION.exec(String(name).trim());
  return match !== null && isHiddenType(match[2]);
}

const roleOf = (permission) => TYPE_PERMISSION.exec(String(permission).trim())?.[1] ?? null;

export const visibleTypeIds = (ids) => (ids ?? []).filter((id) => !isHiddenType(id));

export const visibleTypesText = (types) => visibleTypeIds(String(types ?? '').split(',').filter(Boolean)).join(',');

const visibleKeys = (byType) => Object.fromEntries(Object.entries(byType ?? {}).filter(([id]) => !isHiddenType(id)));

const visibleTypes = (types) => (types ?? []).filter((type) => !isHiddenType(type.id));

const withVisibleLinks = (owners) => (owners ?? []).map((owner) => (owner.booking_type_ids ? { ...owner, booking_type_ids: visibleTypeIds(owner.booking_type_ids) } : owner));

export function visibleMe(me) {
  const held = me.permissions ?? [];
  const permissions = held.filter((name) => !isHiddenPermission(name));
  const keptRoles = new Set(permissions.map(roleOf));
  const goneRoles = new Set(held.filter(isHiddenPermission).map(roleOf).filter((role) => !keptRoles.has(role)));
  const lists = Object.fromEntries(TYPE_LISTS.filter((key) => me[key]).map((key) => [key, visibleTypeIds(me[key])]));
  const goneRights = Object.keys(RIGHTS_OF_LIST).filter((key) => me[key]?.length && !lists[key].length).flatMap((key) => RIGHTS_OF_LIST[key]);
  return {
    ...me,
    ...lists,
    permissions,
    roles: (me.roles ?? []).filter((role) => !goneRoles.has(role)),
    is_admin: me.is_admin && !goneRoles.has('admin'),
    is_handler_only: me.is_handler_only && [...keptRoles].some((role) => role !== 'user'),
    capabilities: { ...me.capabilities, ...Object.fromEntries(goneRights.map((right) => [right, false])) },
    view_as_options: (me.view_as_options ?? []).map((option) => ({ ...option, types: visibleTypeIds(option.types) })).filter((option) => option.types.length),
    ...(me.view_as ? { view_as: { ...me.view_as, types: visibleTypeIds(me.view_as.types) } } : {}),
  };
}

export function visibleCatalog(catalog) {
  return {
    ...catalog,
    booking_types: visibleTypes(catalog.booking_types),
    booking_type_statuses: visibleKeys(catalog.booking_type_statuses),
    workflows: visibleKeys(catalog.workflows),
    statuses: (catalog.statuses ?? []).filter((status) => !isHiddenStatus(status.id)),
    units: withVisibleLinks(catalog.units),
    departments: withVisibleLinks(catalog.departments),
  };
}

export function visibleRequesterCatalog(catalog) {
  const groupsOf = (topic) => (topic.groups ?? []).map((group) => ({ ...group, booking_types: visibleTypes(group.booking_types) })).filter((group) => group.booking_types.length);
  return {
    ...catalog,
    topics: (catalog?.topics ?? []).map((topic) => ({ ...topic, groups: groupsOf(topic) })).filter((topic) => topic.groups.length),
    domains: visibleTypes(catalog?.domains),
  };
}

export function visibleOverview(overview) {
  return {
    ...overview,
    by_type: visibleKeys(overview.by_type),
    by_type_stage: visibleKeys(overview.by_type_stage),
    workflow: { ...overview.workflow, booking_types: (overview.workflow?.booking_types ?? []).filter(isShownRow) },
  };
}

export function visibleHome(home) {
  return { ...home, domains: home.domains.filter(isShownRow), by_type_stage: visibleKeys(home.by_type_stage) };
}

export function visibleStatistics(statistics) {
  const types = statistics.booking_types.filter(isShownRow);
  const sum = (key) => types.reduce((total, type) => total + (type[key] ?? 0), 0);
  const overdue = types.some((type) => type.overdue != null) ? sum('overdue') : null;
  return { ...statistics, totals: { ...statistics.totals, total: sum('total'), open: sum('open'), closed: sum('closed'), overdue }, booking_types: types };
}

export function visibleSync(sync) {
  const conflicts = sync.conflicts.filter((conflict) => !isHiddenStatus(conflict.internal_status_id) && !isHiddenStatus(conflict.external_status_id));
  const pending = sync.pending_decisions.filter((decision) => !isHiddenStatus(decision.status_id));
  const openIn = (list) => list.filter((conflict) => conflict.state === 'open').length;
  return {
    ...sync,
    conflicts,
    pending_decisions: pending,
    health: {
      ...sync.health,
      open_conflicts: sync.health.open_conflicts - openIn(sync.conflicts) + openIn(conflicts),
      pending_decisions: sync.health.pending_decisions - sync.pending_decisions.length + pending.length,
    },
  };
}

export function visibleSyncFile(answer) {
  return { ...answer, records: answer.records.filter((record) => !isHiddenStatus(record.status_id)) };
}

const VISIBLE_DETAIL = {
  permissions: (names) => names.filter((name) => !isHiddenPermission(name)),
  booking_type_ids: visibleTypeIds,
};

function visibleDetails(details) {
  if (!details) return details;
  return Object.fromEntries(Object.entries(details).map(([key, value]) => [key, VISIBLE_DETAIL[key] && Array.isArray(value) ? VISIBLE_DETAIL[key](value) : value]));
}

export const visibleAuditRow = (row) => ({ ...row, before: visibleDetails(row.before), after: visibleDetails(row.after) });

export async function loadVisiblePage(load, params, typeKey) {
  let page = await load(params);
  const { page: firstPage, total } = page.meta;
  let rows = page.data.filter(isShownRow);
  while (!rows.length && page.meta.page < page.meta.last_page) {
    page = await load({ ...params, page: page.meta.page + 1 });
    rows = page.data.filter(isShownRow);
  }
  const countHidden = firstPage === 1 && total > 0 && !params[typeKey];
  const hidden = countHidden ? await Promise.all(HIDDEN_TYPE_IDS.map((id) => load({ ...params, [typeKey]: id, page: 1, per_page: 1 }))) : [];
  return { ...page, data: rows, meta: { ...page.meta, total: hidden.reduce((left, answer) => left - answer.meta.total, total) } };
}

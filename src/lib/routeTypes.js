export const CLEARANCE_GRANT_TYPE_ID = 14;

export const ICT_ROUTE_TYPES = [20, 21, 22, 23, 24, 25, 26];

export const ICT_GATED_TYPES = [24, 26];

export const ROUTE_TYPES = [CLEARANCE_GRANT_TYPE_ID, ...ICT_ROUTE_TYPES];

export function hasOwnRoute(bookingTypeId, catalog) {
  const id = Number(bookingTypeId);
  if (catalog?.routes && (catalog.routes[String(id)] ?? catalog.routes[id])) return true;
  return ROUTE_TYPES.includes(id);
}

export const isRouteStatus = (statusId) => Number(statusId) >= 101;

export const CLEARANCE_STAGE_ORDER = ['interview_assignment', 'interview_scheduled', 'interviewed', 'awaiting_clearance'];

export const SERVICE_DESK_STAGE_ORDER = ['service_desk_queue', 'service_desk_handling'];

export const GATED_DESK_STAGE_ORDER = ['infosec_approval', ...SERVICE_DESK_STAGE_ORDER];

export const ROUTE_STAGE_ORDER = [...CLEARANCE_STAGE_ORDER, 'infosec_approval', ...SERVICE_DESK_STAGE_ORDER];

export const SECTION_LABELS = { requester: 'פרטים נוספים', handler: 'למילוי על ידי גורמים רלוונטיים' };

const ROLE = {
  user: { id: 5, name: 'user', label: 'משתמש' },
  vice_approver: { id: 4, name: 'vice_approver', label: 'גורם מטפל' },
  infosec_officer: { id: 101, name: 'infosec_officer', label: 'קצין ביטחון מידע' },
  department_security_officer: { id: 103, name: 'department_security_officer', label: 'קב"ט מחלקתי' },
  interview_coordinator: { id: 104, name: 'interview_coordinator', label: 'מתאם תחקיר' },
  admin_ict: { id: 152, name: 'admin_ict', label: 'מפקד תקשוב' },
  admin_infosec: { id: 102, name: 'admin_infosec', label: 'מפקד ביטחון מידע' },
};

const CLEARANCE_STEPS = [
  { status_id: 101, label: 'הקצאה לתחקיר' },
  { status_id: 102, label: 'נקבע מול המועמד' },
  { status_id: 103, label: 'תוחקר' },
  { status_id: 104, label: 'ממתין לקבלת הכשר' },
  { status_id: 105, label: 'קיבל הכשר ביטחוני' },
];

const SERVICE_DESK_STEPS = [
  { status_id: 1, label: 'הקריאה נשלחה' },
  { status_id: 151, label: 'בטיפול המוקד' },
  { status_id: 5, label: 'סיום טיפול' },
];

const STEP_KEYS = { 1: 'received', 5: 'completed', 101: 'interview_assignment', 102: 'interview_scheduled', 103: 'interviewed', 104: 'awaiting_clearance', 105: 'clearance_granted', 151: 'in_service_desk', 152: 'awaiting_infosec_approval' };

const ROUTE_KNOWLEDGE = {
  clearance_grant: {
    stages: CLEARANCE_STAGE_ORDER,
    stageOf: { 101: 'interview_assignment', 102: 'interview_scheduled', 103: 'interviewed', 104: 'awaiting_clearance' },
    handlerStages: ['interview_assignment', 'interviewed'],
    handlerSection: true,
    roleLabels: {},
    statusLabels: { 4: 'נדחתה ע"י קצין ביטחון מידע' },
  },
  ict_service_desk: {
    stages: SERVICE_DESK_STAGE_ORDER,
    stageOf: { 1: 'service_desk_queue', 151: 'service_desk_handling' },
    handlerStages: SERVICE_DESK_STAGE_ORDER,
    handlerSection: false,
    roleLabels: { vice_approver: 'נציג מוקד' },
    statusLabels: { 1: 'הקריאה נשלחה', 5: 'סיום טיפול', 6: 'בוטלה ע"י המבקש', 7: 'נסגרה ללא ביצוע' },
  },
  ict_infosec_gated: {
    stages: GATED_DESK_STAGE_ORDER,
    stageOf: { 152: 'infosec_approval', 1: 'service_desk_queue', 151: 'service_desk_handling' },
    handlerStages: SERVICE_DESK_STAGE_ORDER,
    handlerSection: false,
    roleLabels: { vice_approver: 'נציג מוקד' },
    statusLabels: { 152: 'ממתין לאישור ביטחון מידע', 1: 'הקריאה נשלחה', 4: 'נדחתה ע"י קצין ביטחון מידע', 5: 'סיום טיפול', 6: 'בוטלה ע"י המבקש', 7: 'נסגרה ללא ביצוע' },
  },
};

const SERVICE_DESK_ROUTE = {
  key: 'ict_service_desk',
  initial_status_id: 1,
  success_status_id: 5,
  status_ids: [1, 151, 5, 7, 6],
  steps: SERVICE_DESK_STEPS,
  requester_role: ROLE.user,
  owner_role: ROLE.admin_ict,
  roles: [ROLE.vice_approver, ROLE.admin_ict],
  assignment: { statuses: [1, 151], assigners: ['admin_ict'], candidates: ['vice_approver', 'admin_ict'], self: ['vice_approver'] },
};

const GATED_DESK_ROUTE = {
  ...SERVICE_DESK_ROUTE,
  key: 'ict_infosec_gated',
  status_ids: [152, 1, 151, 5, 7, 6, 4],
  steps: [{ status_id: 152, label: 'אישור ביטחון מידע' }, ...SERVICE_DESK_STEPS],
  roles: [ROLE.vice_approver, ROLE.admin_ict, ROLE.infosec_officer],
};

const FALLBACK_ROUTES = {
  [CLEARANCE_GRANT_TYPE_ID]: {
    key: 'clearance_grant',
    initial_status_id: 101,
    success_status_id: 105,
    status_ids: [101, 102, 103, 104, 105, 4],
    steps: CLEARANCE_STEPS,
    requester_role: ROLE.department_security_officer,
    owner_role: ROLE.infosec_officer,
    roles: [ROLE.infosec_officer, ROLE.interview_coordinator, ROLE.admin_infosec],
    assignment: { statuses: [101, 102, 103, 104], assigners: ['infosec_officer'], candidates: ['interview_coordinator', 'infosec_officer'], self: ['interview_coordinator'] },
  },
  ...Object.fromEntries(ICT_ROUTE_TYPES.map((id) => [id, ICT_GATED_TYPES.includes(id) ? GATED_DESK_ROUTE : SERVICE_DESK_ROUTE])),
};

const TERMINAL_STATUS_IDS = [4, 5, 6, 7, 12, 13, 105];

function stepKey(step, catalog) {
  if (step.key) return step.key;
  const status = (catalog?.statuses ?? []).find((candidate) => Number(candidate.id) === Number(step.status_id));
  return status?.name ?? STEP_KEYS[step.status_id] ?? String(step.status_id);
}

function stageOfStatus(statusId, route, catalog) {
  const id = Number(statusId);
  if (id === Number(route.success_status_id) || TERMINAL_STATUS_IDS.includes(id)) return 'closed';
  const known = ROUTE_KNOWLEDGE[route.key];
  if (known) return known.stageOf[id] ?? known.stages[0];
  const steps = route.steps ?? [];
  const step = steps.find((candidate) => Number(candidate.status_id) === id) ?? steps[0];
  return step ? stepKey(step, catalog) : 'closed';
}

function routeRole(role, known) {
  if (!role) return role;
  const label = known?.roleLabels?.[role.name] ?? role.label;
  return label === undefined ? role : { ...role, label: String(label).trim() };
}

export function routeOf(bookingTypeId, catalog) {
  const id = Number(bookingTypeId);
  const served = catalog?.routes?.[String(id)] ?? catalog?.routes?.[id] ?? null;
  const route = served ?? FALLBACK_ROUTES[id] ?? null;
  if (!route) return null;
  const known = ROUTE_KNOWLEDGE[route.key] ?? null;
  return {
    ...route,
    steps: (route.steps ?? []).map((step) => ({ ...step, key: stepKey(step, catalog), stage: stageOfStatus(step.status_id, route, catalog) })),
    requester_role: routeRole(route.requester_role, known),
    owner_role: routeRole(route.owner_role, known),
    roles: (route.roles ?? []).map((role) => routeRole(role, known)),
  };
}

export function routeSteps(bookingTypeId, catalog) {
  return routeOf(bookingTypeId, catalog)?.steps ?? [];
}

export function routeStageOf(statusId, bookingTypeId, catalog) {
  const route = routeOf(bookingTypeId, catalog);
  return route ? stageOfStatus(statusId, route, catalog) : null;
}

export function routeStages(bookingTypeId, catalog) {
  const route = routeOf(bookingTypeId, catalog);
  if (!route) return [];
  const known = ROUTE_KNOWLEDGE[route.key];
  return known ? [...known.stages] : route.steps.slice(0, -1).map((step) => step.stage);
}

export function routeHandlerStages(bookingTypeId, catalog) {
  const route = routeOf(bookingTypeId, catalog);
  if (!route) return [];
  return [...(ROUTE_KNOWLEDGE[route.key]?.handlerStages ?? routeStages(bookingTypeId, catalog))];
}

export function hasHandlerSection(bookingTypeId, catalog) {
  const route = routeOf(bookingTypeId, catalog);
  if (!route) return false;
  return ROUTE_KNOWLEDGE[route.key]?.handlerSection ?? true;
}

export function routeRoleLabel(roleName, bookingTypeId, catalog) {
  const route = routeOf(bookingTypeId, catalog);
  if (!route) return null;
  return [route.requester_role, route.owner_role, ...(route.roles ?? [])].find((role) => role?.name === roleName)?.label ?? null;
}

export function routeStatusLabel(statusId, bookingTypeId, catalog) {
  const route = routeOf(bookingTypeId, catalog);
  return route ? ROUTE_KNOWLEDGE[route.key]?.statusLabels?.[Number(statusId)] ?? null : null;
}

export function sectionLabel(sectionId, catalog) {
  const served = (catalog?.sections ?? []).find((section) => section.id === sectionId);
  return served?.label ?? SECTION_LABELS[sectionId] ?? sectionId;
}

export function routeRoles(bookingTypeId, catalog) {
  const route = routeOf(bookingTypeId, catalog);
  if (!route) return [];
  const others = (route.roles ?? []).filter((role) => role.name !== route.owner_role?.name);
  return [route.requester_role, route.owner_role, ...others].filter(Boolean);
}

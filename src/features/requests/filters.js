import { keepDepartments } from '@/lib/departments';
import { unitsWithin } from '@/lib/unitSelection';
import { topicHandlerQuery, topicHandlerStages } from '@/lib/topicTypes';

export const DEFAULT_FILTERS = {
  view: 'open',
  q: '',
  types: '',
  stage: '',
  statuses: '',
  units: '',
  departments: '',
  handler: '',
  assigned: '',
  from: '',
  to: '',
  ids: '',
  sort: 'status_changed_at',
  dir: 'desc',
  page: 1,
};

export const SORTS = [
  { value: 'status_changed_at|desc', label: 'עדכון אחרון', sort: 'status_changed_at', dir: 'desc' },
  { value: 'stage_age_hours|desc', label: 'הממתינות הכי הרבה זמן', sort: 'stage_age_hours', dir: 'desc' },
  { value: 'created_at|desc', label: 'נפתחו לאחרונה', sort: 'created_at', dir: 'desc' },
  { value: 'created_at|asc', label: 'נפתחו ראשונות', sort: 'created_at', dir: 'asc' },
  { value: 'serial_number|asc', label: 'מספר קריאה', sort: 'serial_number', dir: 'asc' },
  { value: 'stage_due_at|asc', label: 'מועד התחקיר', sort: 'stage_due_at', dir: 'asc', routeOnly: true },
];

const VIEWS = ['open', 'mine', 'overdue', 'decide', 'all'];
const SORT_KEYS = SORTS.map((s) => s.sort);
const TEXT_KEYS = ['q', 'types', 'stage', 'statuses', 'units', 'departments', 'handler', 'assigned', 'from', 'to', 'ids'];

export function parseFilters(params) {
  const filters = { ...DEFAULT_FILTERS };

  const view = params.get('view');
  if (view && (VIEWS).includes(view)) filters.view = view;

  for (const key of TEXT_KEYS) filters[key] = (params.get(key) ?? '').trim();

  const sort = params.get('sort');
  if (sort && (SORT_KEYS).includes(sort)) filters.sort = sort;
  if (params.get('dir') === 'asc' || params.get('dir') === 'desc') filters.dir = params.get('dir');

  const page = Number(params.get('page'));
  if (Number.isInteger(page) && page > 1) filters.page = page;

  return filters;
}

/** The filters inside the site's chosen units (null: all): a unit or a department of another one, from an old link, is dropped. */
export function withinUnits(filters, selected, catalog) {
  if (!selected) return filters;
  const { units } = unitsWithin(filters.units, selected);
  return { ...filters, units, departments: filters.departments && keepDepartments(catalog, units || selected.join(','), filters.departments) };
}

export function toSearchParams(filters, keep) {
  const params = new URLSearchParams(keep?.toString() ?? '');
  for (const key of ['view', 'sort', 'dir', 'page', ...TEXT_KEYS]) params.delete(key);

  if (filters.view !== DEFAULT_FILTERS.view) params.set('view', filters.view);
  for (const key of TEXT_KEYS) if (filters[key]) params.set(key, filters[key]);
  if (filters.sort !== DEFAULT_FILTERS.sort || filters.dir !== DEFAULT_FILTERS.dir) {
    params.set('sort', filters.sort);
    params.set('dir', filters.dir);
  }
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}

export function toApiParams(filters, perPage = 25) {
  return {
    q: filters.q,
    types: filters.types,
    stage: topicHandlerStages(filters.stage),
    statuses: filters.statuses,
    ...(filters.stage === 'topic_handler' ? topicHandlerQuery(filters.types, filters.statuses) : {}),
    units: filters.units,
    departments: filters.departments,
    handler: filters.handler,
    assigned_to: filters.assigned,
    from: filters.from,
    to: filters.to,
    ids: filters.ids,
    open_only: filters.view === 'open' || filters.view === 'mine' || filters.view === 'overdue',
    mine: filters.view === 'mine',
    overdue: filters.view === 'overdue',
    sync: filters.view === 'decide' ? 'conflict' : '',
    sort: filters.sort,
    dir: filters.dir,
    page: filters.page,
    per_page: perPage,
  };
}

export function advancedCount(filters) {
  return (['types', 'stage', 'statuses', 'units', 'departments', 'from', 'to', 'handler', 'assigned']).filter((key) => filters[key]).length;
}

export function legacyQueueTarget(search = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (Array.isArray(value)) value.forEach((part) => params.append(key, part));
    else if (value != null) params.set(key, value);
  }
  params.set('view', 'mine');
  if (!params.has('sort')) params.set('sort', 'stage_age_hours');
  if (!params.has('dir')) params.set('dir', 'desc');
  return '/requests?' + params.toString();
}

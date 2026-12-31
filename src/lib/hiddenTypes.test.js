import { describe, expect, it, vi } from 'vitest';
import {
  isHiddenPermission,
  isHiddenType,
  loadVisiblePage,
  visibleAuditRow,
  visibleCatalog,
  visibleHome,
  visibleMe,
  visibleOverview,
  visibleRequesterCatalog,
  visibleStatistics,
  visibleSync,
  visibleSyncFile,
  visibleTypeIds,
  visibleTypesText,
} from './hiddenTypes';

const person = (patch) => ({
  user: { uuid: 'u1' },
  roles: [],
  permissions: [],
  capabilities: { 'dashboard.view': false, 'users.manage': false, 'reports.view': false, 'targets.manage': false, 'audit.view': false },
  is_super_admin: false,
  is_admin: false,
  commanded_booking_types: [],
  managed_booking_types: [],
  dashboard_booking_types: [],
  route_booking_types: [],
  route_owner_booking_types: [],
  view_as_options: [],
  ...patch,
});

describe('the barber type is hidden', () => {
  it('knows the type and its permissions, whatever the role', () => {
    expect([5, '5', 1, 15, 25].map(isHiddenType)).toEqual([true, true, false, false, false]);
    expect(['user_5', 'approver_5', 'admin_5', 'admin_ict_25', 'user_15', 'approver'].map(isHiddenPermission)).toEqual([true, true, true, false, false, false]);
  });

  it('drops the type from a list of ids and from the types of an address', () => {
    expect(visibleTypeIds([1, 5, 8])).toEqual([1, 8]);
    expect(visibleTypeIds(null)).toEqual([]);
    expect(visibleTypesText('1,5,8')).toBe('1,8');
    expect(visibleTypesText([5, 8])).toBe('8');
    expect(visibleTypesText('5')).toBe('');
    expect(visibleTypesText(undefined)).toBe('');
  });
});

describe('visibleMe', () => {
  it('leaves a person who has nothing to do with the barber exactly as the server sent them', () => {
    const cars = person({ roles: ['approver', 'user'], permissions: ['approver_1', 'user_1'], managed_booking_types: [1], dashboard_booking_types: [1], capabilities: { 'dashboard.view': true, 'users.manage': false } });
    expect(visibleMe(cars)).toEqual(cars);
  });

  it('leaves the barber with no role, no domain and no dashboard', () => {
    const barber = visibleMe(person({ roles: ['approver', 'user'], permissions: ['approver_5', 'user_1', 'user_5'], managed_booking_types: [5], dashboard_booking_types: [5], capabilities: { 'dashboard.view': true, 'reports.view': false } }));
    expect(barber.roles).toEqual(['user']);
    expect(barber.permissions).toEqual(['user_1']);
    expect(barber.managed_booking_types).toEqual([]);
    expect(barber.dashboard_booking_types).toEqual([]);
    expect(barber.capabilities).toEqual({ 'dashboard.view': false, 'reports.view': false });
  });

  it('leaves the holder of the barber role alone a plain user, with no queue of their own', () => {
    const only = visibleMe(person({ roles: ['barber', 'user'], permissions: ['barber_5', 'user_1'], is_handler_only: true, managed_booking_types: [5], dashboard_booking_types: [5], capabilities: { 'dashboard.view': true } }));
    expect([only.roles, only.permissions, only.is_handler_only, only.capabilities['dashboard.view']]).toEqual([['user'], ['user_1'], false, false]);
    const both = visibleMe(person({ roles: ['barber', 'vice_approver'], permissions: ['barber_5', 'vice_approver_5', 'vice_approver_1'], is_handler_only: true }));
    expect([both.roles, both.permissions, both.is_handler_only]).toEqual([['vice_approver'], ['vice_approver_1'], true]);
  });

  it('leaves the type out of the types a רמ"ד תו"ב only looks at', () => {
    const viewer = visibleMe(person({ roles: ['control_officer'], permissions: ['control_officer_1', 'control_officer_5'], managed_booking_types: [1, 5], dashboard_booking_types: [1, 5], viewed_booking_types: [1, 5], capabilities: { 'dashboard.view': true } }));
    expect([viewer.viewed_booking_types, viewer.managed_booking_types, viewer.permissions, viewer.roles, viewer.capabilities['dashboard.view']]).toEqual([[1], [1], ['control_officer_1'], ['control_officer'], true]);
    expect(visibleMe(person({})).viewed_booking_types).toBeUndefined();
  });

  it('keeps the other domains of an approver who is also the barber', () => {
    const both = visibleMe(person({ roles: ['approver'], permissions: ['approver_3', 'approver_5'], managed_booking_types: [3, 5], dashboard_booking_types: [3, 5], capabilities: { 'dashboard.view': true } }));
    expect(both.roles).toEqual(['approver']);
    expect(both.permissions).toEqual(['approver_3']);
    expect(both.managed_booking_types).toEqual([3]);
    expect(both.dashboard_booking_types).toEqual([3]);
    expect(both.capabilities['dashboard.view']).toBe(true);
  });

  it('keeps a commander of other domains, and closes the management of a commander of the barber alone', () => {
    const rights = { 'dashboard.view': true, 'users.manage': true, 'reports.view': true, 'targets.manage': true, 'audit.view': false };
    const camp = visibleMe(person({ roles: ['admin'], is_admin: true, permissions: ['admin_1', 'admin_5'], commanded_booking_types: [1, 5], dashboard_booking_types: [1, 5], report_booking_types: [1, 5], capabilities: rights }));
    expect([camp.is_admin, camp.roles, camp.commanded_booking_types, camp.report_booking_types, camp.capabilities]).toEqual([true, ['admin'], [1], [1], rights]);
    const alone = visibleMe(person({ roles: ['admin'], is_admin: true, permissions: ['admin_5'], commanded_booking_types: [5], dashboard_booking_types: [5], report_booking_types: [5], capabilities: rights }));
    expect([alone.is_admin, alone.roles, Object.values(alone.capabilities).some(Boolean)]).toEqual([false, [], false]);
  });

  it('keeps every right of the super admin, who holds no permission of a type', () => {
    const rights = { 'dashboard.view': true, 'users.manage': true, 'audit.view': true };
    const admin = visibleMe(person({ is_super_admin: true, roles: ['super_admin'], commanded_booking_types: [1, 5, 14], managed_booking_types: [1, 5, 14], dashboard_booking_types: [1, 5, 14], route_booking_types: [14], capabilities: rights }));
    expect(admin.roles).toEqual(['super_admin']);
    expect(admin.capabilities).toEqual(rights);
    expect(admin.dashboard_booking_types).toEqual([1, 14]);
  });

  it('never offers to view as the barber', () => {
    const me = visibleMe(person({ view_as_options: [{ role: 'approver', types: [1, 5] }, { role: 'barber', types: [5] }], view_as: { role: 'approver', types: [1, 5] } }));
    expect(me.view_as_options).toEqual([{ role: 'approver', types: [1] }]);
    expect(me.view_as).toEqual({ role: 'approver', types: [1] });
  });
});

describe('the catalogs', () => {
  it('lists no barber type, no status only the barber has, and no link of a unit to it', () => {
    const catalog = visibleCatalog({
      booking_types: [{ id: 1 }, { id: 5 }, { id: 15 }],
      booking_type_statuses: { 1: [1, 5], 5: [1, 6, 11, 12, 13] },
      workflows: { 1: { stations: [] }, 5: { stations: [] } },
      statuses: [{ id: 1 }, { id: 11 }, { id: 12 }, { id: 13 }, { id: 14 }],
      units: [{ id: 1, booking_type_ids: [1, 5] }, { id: 2 }],
      departments: [{ id: 7, booking_type_ids: [5] }],
      sections: ['kept'],
    });
    expect(catalog.booking_types).toEqual([{ id: 1 }, { id: 15 }]);
    expect(catalog.booking_type_statuses).toEqual({ 1: [1, 5] });
    expect(Object.keys(catalog.workflows)).toEqual(['1']);
    expect(catalog.statuses.map((status) => status.id)).toEqual([1, 14]);
    expect(catalog.units).toEqual([{ id: 1, booking_type_ids: [1] }, { id: 2 }]);
    expect(catalog.departments).toEqual([{ id: 7, booking_type_ids: [] }]);
    expect(catalog.sections).toEqual(['kept']);
  });

  it('offers no barber request, and no topic or group that held only it', () => {
    const catalog = visibleRequesterCatalog({
      domains: [{ id: 5 }, { id: 8 }],
      topics: [
        { name: 'camp', groups: [{ id: 1, booking_types: [{ id: 5 }] }, { id: 2, booking_types: [{ id: 1 }, { id: 5 }] }] },
        { name: 'welfare', groups: [{ id: 3, booking_types: [{ id: 5 }] }] },
      ],
    });
    expect(catalog.domains).toEqual([{ id: 8 }]);
    expect(catalog.topics).toEqual([{ name: 'camp', groups: [{ id: 2, booking_types: [{ id: 1 }] }] }]);
  });
});

describe('the figures', () => {
  it('counts the open requests of the other domains only', () => {
    const workflow = { window_days: 30, booking_types: [{ booking_type_id: 1, opened: 2 }, { booking_type_id: 5, opened: 9 }] };
    expect(visibleOverview({ awaiting_me: { count: 3 }, by_type: { 1: 2, 5: 9 }, by_type_stage: { 1: { approver: 2 }, 5: { barber: 9 } }, workflow }))
      .toEqual({ awaiting_me: { count: 3 }, by_type: { 1: 2 }, by_type_stage: { 1: { approver: 2 } }, workflow: { window_days: 30, booking_types: [{ booking_type_id: 1, opened: 2 }] } });
    expect(visibleHome({ domains: [{ booking_type_id: 1 }, { booking_type_id: 5 }], by_type_stage: { 5: { barber: 9 } } })).toEqual({ domains: [{ booking_type_id: 1 }], by_type_stage: {} });
  });

  it('sums the totals again without the barber', () => {
    const shown = visibleStatistics({
      totals: { total: 30, open: 12, closed: 18, overdue: 6 },
      booking_types: [
        { booking_type_id: 1, total: 10, open: 4, closed: 6, overdue: 1 },
        { booking_type_id: 5, total: 15, open: 6, closed: 9, overdue: 5 },
        { booking_type_id: 15, total: 5, open: 2, closed: 3, overdue: null },
      ],
    });
    expect(shown.totals).toEqual({ total: 15, open: 6, closed: 9, overdue: 1 });
    expect(shown.booking_types.map((type) => type.booking_type_id)).toEqual([1, 15]);
  });

  it('has no overdue figure when only the barber had a target', () => {
    const shown = visibleStatistics({ totals: { overdue: 5 }, booking_types: [{ booking_type_id: 1, overdue: null }, { booking_type_id: 5, overdue: 5 }] });
    expect(shown.totals.overdue).toBeNull();
  });
});

describe('the sync screen', () => {
  it('shows and counts only the conflicts and decisions of the other domains', () => {
    const shown = visibleSync({
      health: { open_conflicts: 2, pending_decisions: 3, failed_files: 1 },
      conflicts: [
        { id: 1, internal_status_id: 11, external_status_id: 6, state: 'open' },
        { id: 2, internal_status_id: 15, external_status_id: 7, state: 'open' },
        { id: 3, internal_status_id: 1, external_status_id: 12, state: 'resolved' },
      ],
      pending_decisions: [{ status_id: 11 }, { status_id: 15 }, { status_id: 13 }],
    });
    expect(shown.conflicts.map((conflict) => conflict.id)).toEqual([2]);
    expect(shown.pending_decisions).toEqual([{ status_id: 15 }]);
    expect(shown.health).toEqual({ open_conflicts: 1, pending_decisions: 1, failed_files: 1 });
  });

  it('lists the records of a file without the barber\'s', () => {
    expect(visibleSyncFile({ file: { id: 1 }, records: [{ status_id: 11 }, { status_id: 5 }, { changes: 1 }] })).toEqual({ file: { id: 1 }, records: [{ status_id: 5 }, { changes: 1 }] });
  });
});

describe('visibleAuditRow', () => {
  it('keeps a change of permissions or of a unit\'s domains, without the barber in it', () => {
    const row = visibleAuditRow({ id: 1, before: { permissions: ['user_5'] }, after: { permissions: ['user_5', 'approver_1'], booking_type_ids: [1, 5], note: 'user_5' } });
    expect(row).toEqual({ id: 1, before: { permissions: [] }, after: { permissions: ['approver_1'], booking_type_ids: [1], note: 'user_5' } });
    expect(visibleAuditRow({ id: 2, before: null, after: null })).toEqual({ id: 2, before: null, after: null });
  });
});

describe('loadVisiblePage', () => {
  const PAGES = { 1: [5, 5], 2: [5, 1], 3: [8] };
  const load = () => vi.fn(async (params) => (params.type === 5
    ? { data: [], meta: { total: 3 } }
    : { data: PAGES[params.page].map((id) => ({ booking_type_id: id })), meta: { page: params.page, last_page: 3, total: 5 } }));

  it('skips a page that holds only barber rows, and counts without them', async () => {
    const list = load();
    const page = await loadVisiblePage(list, { page: 1, per_page: 2 }, 'type');
    expect(page.data).toEqual([{ booking_type_id: 1 }]);
    expect(page.meta).toEqual({ page: 2, last_page: 3, total: 2 });
    expect(list).toHaveBeenLastCalledWith({ page: 1, per_page: 1, type: 5 });
  });

  it('asks once for a later page, whose total nobody reads', async () => {
    const list = load();
    expect((await loadVisiblePage(list, { page: 3 }, 'type')).data).toEqual([{ booking_type_id: 8 }]);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('asks once when another domain was picked', async () => {
    const list = vi.fn(async () => ({ data: [{ booking_type_id: 1 }], meta: { page: 1, last_page: 1, total: 1 } }));
    expect((await loadVisiblePage(list, { page: 1, type: 1 }, 'type')).meta.total).toBe(1);
    expect(list).toHaveBeenCalledTimes(1);
  });
});

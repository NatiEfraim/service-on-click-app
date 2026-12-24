import { describe, expect, it } from 'vitest';

import { buildNav, canAct, canActOn, canOpenDomains, commandedTypeIds, viceApprovedCampTypeIds, hasOwnQueue, homeKind, isActivePath, isCommander, isRequesterPath, requestsHref, reportTypeIds } from './nav';

const NO_CAPABILITIES = {
  'audit.view': false,
  'sync.view': false,
  'sync.operate': false,
  'sla.manage': false,
  'config.global': false,
  'users.manage': false,
  'dashboard.view': false,
  'reports.view': false,
  'targets.manage': false,
};

function makeMe(over = {}) {
  const { caps = [], ...rest } = over;
  return {
    user: { uuid: 'u', personal_number: '1', personal_id: null, full_name: 'x', unit_id: 1, unit_name: 'H', department_id: null, department_name: null },
    roles: [],
    permissions: [],
    capabilities: { ...NO_CAPABILITIES, ...Object.fromEntries(caps.map((c) => [c, true])) },
    is_super_admin: false,
    is_admin: false,
    is_handler_only: false,
    managed_booking_types: [1],
    dashboard_booking_types: [1],
    ...rest,
  };
}

const labels = (me) => buildNav(me).filter((entry) => entry.kind !== 'action').map((entry) => entry.id);

describe('tutorials entry', () => {
  it('is the last entry for every signed-in user, even a borrowed handler view', () => {
    for (const me of [makeMe(), makeMe({ is_super_admin: true }), makeMe({ is_handler_only: true })]) {
      expect(buildNav(me).at(-1)).toEqual({ kind: 'action', id: 'tutorials', label: 'מדריכים' });
    }
  });
});

describe('buildNav', () => {
  it('does not grant real account privileges to a borrowed handler view', () => {
    const me = makeMe({
      roles: ['super_admin', 'admin'],
      permissions: ['vice_approver_1'],
      is_handler_only: true,
      view_as: { role: 'vice_approver', types: [1] },
    });
    expect(labels(me)).toEqual(['start', 'requests', 'domains']);
    expect(canOpenDomains(me)).toBe(true);
    expect(requestsHref(me)).toContain('view=mine');
  });

  it('gives the super admin every screen (the queue only if they also act on a type)', () => {
    const me = makeMe({ is_super_admin: true, caps: ['audit.view', 'sync.view', 'sync.operate', 'config.global', 'users.manage', 'dashboard.view', 'reports.view', 'targets.manage'] });
    expect(labels(me)).toEqual(['start', 'home', 'requests', 'reports', 'manage', 'audit', 'sync']);
    const manage = buildNav(me).find((entry) => entry.id === 'manage');
    expect(manage?.kind === 'group' && manage.items.map((item) => item.id)).toEqual(['domains', 'users', 'org', 'ranks', 'hatch', 'vatican-sync']);
  });

  it('gives an admin the list and users management, but not the service domains, history or sync', () => {
    const me = makeMe({ is_admin: true, caps: ['users.manage', 'dashboard.view', 'reports.view', 'targets.manage'] });
    expect(labels(me)).toEqual(['start', 'home', 'requests', 'reports', 'users']);
  });

  it('keeps the Vatican sync screen for the super admin, even from an admin with global config', () => {
    const me = makeMe({ is_admin: true, caps: ['users.manage', 'config.global'] });
    const ids = buildNav(me).flatMap((entry) => (entry.kind === 'group' ? entry.items.map((item) => item.id) : [entry.id]));
    expect(ids).not.toContain('vatican-sync');
  });

  it('gives the service domains to the super admin only', () => {
    const me = makeMe({ is_super_admin: true, caps: ['users.manage'] });
    const manage = buildNav(me).find((entry) => entry.id === 'manage');
    expect(manage?.kind === 'group' && manage.items.map((item) => item.id)).toEqual(['domains', 'users', 'hatch', 'vatican-sync']);
  });

  it('gives a vice approver of camp types their domains, as a link of its own, to change the operation settings', () => {
    const me = makeMe({ is_handler_only: true, permissions: ['vice_approver_1', 'vice_approver_8', 'vice_approver_20'], caps: [] });
    expect(viceApprovedCampTypeIds(me)).toEqual([1, 8]);
    expect(canOpenDomains(me)).toBe(true);
    expect(labels(me)).toEqual(['start', 'requests', 'domains']);
    expect(canOpenDomains(makeMe({ is_handler_only: true, permissions: ['vice_approver_20'], caps: [] }))).toBe(false);
  });

  it('gives an approver the queue because they act on bookings, and their domains as a link of its own', () => {
    const me = makeMe({ permissions: ['approver_1', 'approver_2'], caps: ['dashboard.view'] });
    expect(labels(me)).toEqual(['start', 'home', 'requests', 'domains']);
    expect(commandedTypeIds(me)).toEqual([1, 2]);
  });

  it('counts the infosec officer\'s own types as domains, but not the ICT types they merely gate', () => {
    const me = makeMe({ permissions: ['infosec_officer_14', 'infosec_officer_15', 'infosec_officer_16', 'infosec_officer_24', 'infosec_officer_26'], caps: ['dashboard.view'] });
    expect(commandedTypeIds(me)).toEqual([14, 15, 16]);
  });

  it('reduces a handler to the queue alone', () => {
    const me = makeMe({ is_handler_only: true, permissions: ['vice_approver_20'] });
    expect(buildNav(me)).toEqual([expect.objectContaining({ id: 'start', href: '/' }), expect.objectContaining({ id: 'requests', label: 'קריאות', href: '/requests?view=mine&sort=stage_age_hours&dir=desc', counter: 'queue' }), expect.objectContaining({ id: 'tutorials', kind: 'action' })]);
  });
});

describe('canAct', () => {
  it('is true for admins, approvers, vice approvers and control officers, false for plain users', () => {
    expect(canAct(makeMe({ permissions: ['vice_approver_8'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['transportation_control_officer_8'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['in_unit_food_control_officer_11', 'ict_handler_20'] }))).toBe(false); // the server gives these no action
    expect(canAct(makeMe({ permissions: ['approver_1'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['admin_1', 'user_1'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['user_1'] }))).toBe(false);
  });
});

describe('homeKind', () => {
  it('sends each kind of user to their own main screen', () => {
    expect(homeKind(makeMe({ is_handler_only: true }))).toBe('requests');
    expect(homeKind(makeMe({ is_admin: true, caps: ['dashboard.view'], dashboard_booking_types: [1, 2] }))).toBe('tiles');
    expect(homeKind(makeMe({ is_super_admin: true, caps: ['dashboard.view'], dashboard_booking_types: [1, 2] }))).toBe('tiles');
    expect(homeKind(makeMe({ caps: ['dashboard.view'], permissions: ['approver_1'] }))).toBe('dashboard');
    expect(homeKind(makeMe({ caps: ['dashboard.view'], permissions: ['approver_1', 'approver_2'], dashboard_booking_types: [1, 2] }))).toBe('tiles');
    expect(homeKind(makeMe({ is_admin: true, caps: ['dashboard.view'], dashboard_booking_types: [3] }))).toBe('dashboard');
    expect(homeKind(makeMe({ permissions: ['vice_approver_1'] }))).toBe('requests');
    expect(homeKind(makeMe())).toBe('requests');
  });
});

describe('isActivePath', () => {
  it('matches the exact home route only for "/"', () => {
    expect(isActivePath('/', '/')).toBe(true);
    expect(isActivePath('/requests', '/')).toBe(false);
  });

  it('matches a screen and the drill-downs that belong to it', () => {
    expect(isActivePath('/manage/settings/1/3', '/manage/domains', ['/manage/settings'])).toBe(true);
    expect(isActivePath('/dashboard', '/', ['/dashboard'])).toBe(true);
    expect(isActivePath('/requests-old', '/requests')).toBe(false);
  });
});

describe('unified requests navigation', () => {
  it('gives every role exactly one requests entry and defaults to the appropriate view', () => {
    const handler = makeMe({ is_handler_only: true, permissions: ['vice_approver_1'] });
    const approver = makeMe({ permissions: ['approver_5'] });
    const admin = makeMe({ is_admin: true, permissions: ['admin_1'] });
    for (const user of [handler, approver, admin]) {
      expect(buildNav(user).filter((item) => item.id === 'requests')).toHaveLength(1);
      expect(buildNav(user).some((item) => item.id === 'queue')).toBe(false);
    }
    expect(requestsHref(handler)).toContain('view=mine');
    expect(requestsHref(approver)).toContain('view=mine');
    expect(requestsHref(admin)).toContain('view=open');
    expect(isActivePath('/requests', requestsHref(handler))).toBe(true);
  });
  it('lets the super admin see the mine view even without per-type permissions', () => {
    expect(canAct(makeMe({ is_super_admin: true }))).toBe(true);
  });
});

describe('the service desk\'s roles (תקשוב)', () => {
  const ICT = [20, 21, 22, 23, 24, 25, 26];
  const commander = makeMe({
    is_ict_admin: true,
    permissions: ICT.map((id) => `admin_ict_${id}`),
    caps: ['users.manage', 'dashboard.view', 'reports.view', 'targets.manage'],
    managed_booking_types: ICT,
    dashboard_booking_types: ICT,
    route_booking_types: ICT,
    route_owner_booking_types: ICT,
  });
  const representative = makeMe({ is_handler_only: true, permissions: ['vice_approver_20', 'user_20'], managed_booking_types: [20], dashboard_booking_types: [], route_booking_types: [20], route_owner_booking_types: [] });

  it('gives the commander the dashboard, the open requests, the reports, the service domains and the users', () => {
    expect(isCommander(commander)).toBe(true);
    expect(canAct(commander)).toBe(true);
    expect(labels(commander)).toEqual(['start', 'home', 'requests', 'reports', 'manage']);
    const manage = buildNav(commander).find((entry) => entry.id === 'manage');
    expect(manage?.kind === 'group' && manage.items.map((item) => item.id)).toEqual(['domains', 'users']);
    expect(canOpenDomains(commander)).toBe(true);
    expect(requestsHref(commander)).toContain('view=open');
    expect(homeKind(commander)).toBe('tiles');
  });

  it('reduces the representative to the queue of what waits for them', () => {
    expect(isCommander(representative)).toBe(false);
    expect(canAct(representative)).toBe(true);
    expect(labels(representative)).toEqual(['start', 'requests']);
    expect(requestsHref(representative)).toContain('view=mine');
    expect(canOpenDomains(representative)).toBe(false);
  });
});

describe('the ביטחון מידע commander (admin_infosec)', () => {
  const INFOSEC = [14, 15, 16];
  const commander = makeMe({
    is_admin: true,
    is_infosec_admin: true,
    permissions: INFOSEC.map((id) => `admin_infosec_${id}`),
    commanded_booking_types: INFOSEC,
    caps: ['users.manage', 'dashboard.view', 'reports.view', 'targets.manage'],
    managed_booking_types: INFOSEC,
    dashboard_booking_types: INFOSEC,
    route_booking_types: [14],
    route_owner_booking_types: [14],
  });

  it('acts, commands, and opens the service domains and users of its three types', () => {
    expect(canAct(commander)).toBe(true);
    expect(isCommander(commander)).toBe(true);
    expect(canOpenDomains(commander)).toBe(true);
    expect(commandedTypeIds(commander)).toEqual(INFOSEC);
    expect(requestsHref(commander)).toContain('view=open');
    const manage = buildNav(commander).find((entry) => entry.id === 'manage');
    expect(manage?.kind === 'group' && manage.items.map((item) => item.id)).toEqual(['domains', 'users']);
  });

  it('needs commanded_booking_types for its domains: 15 and 16 own no route, and admin_infosec_15 is no admin_15', () => {
    expect(commandedTypeIds({ ...commander, commanded_booking_types: undefined })).toEqual([]);
  });
});

describe('the clearance grant\'s roles', () => {
  it('lets the coordinator and the officer act (the "ממתינות לי" view), and the officer open the domains screens', () => {
    expect(canAct(makeMe({ permissions: ['interview_coordinator_14'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['infosec_officer_14'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['department_security_officer_14'] }))).toBe(false);
    const owner = makeMe({ permissions: ['infosec_officer_14'], caps: ['dashboard.view'], route_booking_types: [14], route_owner_booking_types: [14] });
    expect(buildNav(owner).find((entry) => entry.id === 'domains')).toEqual(expect.objectContaining({ kind: 'link', href: '/manage/domains' }));
    expect(canOpenDomains(owner)).toBe(true);
    expect(canOpenDomains(makeMe({ permissions: ['interview_coordinator_14'], is_handler_only: true, route_booking_types: [14], route_owner_booking_types: [] }))).toBe(false);
  });
});

describe('the service domains screen for a camp commander', () => {
  const commander = { is_super_admin: false, is_admin: true, permissions: ['admin_1', 'admin_2', 'admin_11'], route_owner_booking_types: [] };

  it('opens for a camp commander, on the מפקדת מחנה domains they command', () => {
    expect(canOpenDomains(commander)).toBe(true);
    expect(commandedTypeIds(commander)).toEqual([1, 2, 11]);
  });

  it('never counts a ביטחון מידע / תקשוב type as commanded', () => {
    expect(commandedTypeIds({ ...commander, permissions: ['admin_1', 'admin_15', 'admin_22'] })).toEqual([1]);
  });

  it('stays closed to a role that commands nothing and owns no route', () => {
    expect(canOpenDomains({ is_super_admin: false, permissions: ['vice_approver_20'], route_owner_booking_types: [] })).toBe(false);
  });
});

describe('roles held only in another unit', () => {
  const elsewhere = (permissions, over = {}) =>
    makeMe({ permissions: ['user_1'], all_permissions: ['user_1', ...permissions], unit_roles: [{ unit_id: 2, department_id: null, permissions }], ...over });
  const booking = (unit_id, booking_type_id, department_id = null) => ({ unit_id, booking_type_id, department_id });
  const requests = (me) => buildNav(me).find((entry) => entry.id === 'requests');

  it.each([
    ['approver', 'approver_3', {}, 'view=mine'],
    ['commander', 'admin_3', {}, 'view=open'],
    ['ICT commander', 'admin_ict_20', {}, 'view=open'],
    ['infosec commander', 'admin_infosec_14', {}, 'view=open'],
    ['handler', 'vice_approver_3', { is_handler_only: true }, 'view=mine'],
  ])('%s: has a queue and its counter, and lands like one of the own unit', (_name, permission, over, view) => {
    const me = elsewhere([permission], over);
    expect(canAct(me)).toBe(true);
    expect(hasOwnQueue(me)).toBe(true);
    expect(requests(me).counter).toBe('queue');
    expect(requestsHref(me)).toContain(view);
  });

  it.each([['approver_3', 3], ['admin_3', 3], ['admin_ict_20', 20]])('%s acts on bookings of that unit and type alone', (permission, type) => {
    const me = elsewhere([permission]);
    expect(canActOn(me, booking(2, type))).toBe(true);
    expect(canActOn(me, booking(1, type))).toBe(false);
    expect(canActOn(me, booking(2, 1))).toBe(false);
  });

  it('keeps an own-unit role in the own unit, and a department limit in its department', () => {
    const own = makeMe({ permissions: ['approver_3'], all_permissions: ['approver_3'] });
    expect([canActOn(own, booking(1, 3)), canActOn(own, booking(2, 3))]).toEqual([true, false]);
    const limited = makeMe({ unit_roles: [{ unit_id: 2, department_id: 7, permissions: ['approver_3'] }] });
    expect([canActOn(limited, booking(2, 3, 7)), canActOn(limited, booking(2, 3, 8))]).toEqual([true, false]);
    // without a department the API goes by the opener's, which the payload does not tell
    expect([canActOn(limited, booking(2, 3)), canActOn(limited, booking(2, 4)), canActOn(limited, booking(1, 3))]).toEqual([null, false, false]);
    const both = makeMe({ unit_roles: [{ unit_id: 2, department_id: 7, permissions: ['approver_3'] }, { unit_id: 2, department_id: null, permissions: ['approver_3'] }] });
    expect(canActOn(both, booking(2, 3))).toBe(true);
    expect(canActOn(makeMe({ is_super_admin: true }), booking(9, 3))).toBe(true);
  });

  it('is limited to the viewed role during view-as', () => {
    const me = elsewhere(['admin_3'], { permissions: ['user_1'], view_as: { role: 'user', types: [1] } });
    expect(canAct(me)).toBe(false);
    expect(canActOn(me, booking(2, 3))).toBe(false);
    expect(requestsHref({ ...me, permissions: ['approver_3'] })).toContain('view=mine');
  });
});

describe('isRequesterPath', () => {
  it('lets a requester-only user open the requester home', () => {
    expect(isRequesterPath('/')).toBe(true);
  });
  it('sends every management route to the no-access page', () => {
    for (const path of ['/sync', '/audit', '/reports', '/overview', '/dashboard', '/requests', '/queue', '/manage/hatch', '/manage/users', '/manage/org', '/manage/ranks', '/manage/domains', '/manage/settings/1/2', '/manage/choices/1/2']) {
      expect(isRequesterPath(path)).toBe(false);
    }
  });
});

describe('reportTypeIds', () => {
  it('holds the domains a person commands or approves, not those they only handle', () => {
    expect(reportTypeIds({ permissions: ['approver_3', 'vice_approver_4', 'admin_1', 'admin_ict_20', 'infosec_officer_15'], commanded_booking_types: [1] })).toEqual([1, 3, 20]);
    expect(reportTypeIds({})).toEqual([]);
  });
  it('holds roles in other units too, which only all_permissions lists', () => {
    expect(reportTypeIds({ permissions: [], all_permissions: ['approver_2', 'vice_approver_1'], commanded_booking_types: [] })).toEqual([2]);
  });
  it.each([['admin_3', 3], ['admin_ict_20', 20], ['admin_infosec_14', 14]])('a command in another unit counts: %s', (permission, type) => {
    expect(reportTypeIds({ permissions: [], all_permissions: [permission], commanded_booking_types: [] })).toEqual([type]);
  });
  it('reads permissions only when all_permissions is not sent', () => {
    expect(reportTypeIds({ permissions: ['approver_3'], commanded_booking_types: [] })).toEqual([3]);
    expect(reportTypeIds({ permissions: ['approver_3'], all_permissions: [], commanded_booking_types: [] })).toEqual([]);
  });
  it('a role that only handles does not count in another unit either', () => {
    expect(reportTypeIds({ permissions: [], all_permissions: ['vice_approver_1', 'infosec_officer_15'], commanded_booking_types: [] })).toEqual([]);
  });
});

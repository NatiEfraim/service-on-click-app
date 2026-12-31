import { describe, expect, it } from 'vitest';

import { buildNav, canAct, canOpenDomains, commandedTypeIds, handlesType, viceApprovedCampTypeIds, hasOwnQueue, homeKind, isActivePath, isCommander, isRequesterPath, leadsType, requestsHref } from './nav';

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

const labels = (me) => buildNav(me).map((entry) => entry.id);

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

  it('knows whose domain a type is: its commander and its מפקד תחום, not who only handles it', () => {
    const leads = (me, ...types) => types.filter((type) => leadsType(me, type));
    expect(leads(makeMe({ permissions: ['approver_1', 'admin_8', 'vice_approver_13', 'transportation_control_officer_8'] }), 1, 8, 13)).toEqual([1, 8]);
    expect(leads(makeMe({ is_super_admin: true }), 1, 14, 20)).toEqual([1, 14, 20]);
    expect(leads(makeMe({ is_handler_only: true, permissions: ['vice_approver_1', 'transportation_control_officer_8'] }), 1, 8)).toEqual([]);
  });

  it('counts the infosec officer\'s own types as domains, but not the ICT types they merely gate', () => {
    const me = makeMe({ permissions: ['infosec_officer_14', 'infosec_officer_15', 'infosec_officer_16', 'infosec_officer_24', 'infosec_officer_26'], caps: ['dashboard.view'] });
    expect(commandedTypeIds(me)).toEqual([14, 15, 16]);
  });

  it('reduces a handler to the queue alone', () => {
    const me = makeMe({ is_handler_only: true, permissions: ['vice_approver_20'] });
    expect(buildNav(me)).toEqual([expect.objectContaining({ id: 'start', href: '/' }), expect.objectContaining({ id: 'requests', label: 'ניהול קריאות', href: '/requests?view=mine&sort=stage_age_hours&dir=desc', counter: 'queue' })]);
  });
});

describe('canAct', () => {
  it('is true for admins, approvers, vice approvers and control officers, false for plain users', () => {
    expect(canAct(makeMe({ permissions: ['vice_approver_8'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['transportation_control_officer_8'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['out_unit_food_control_officer_10'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['approver_1'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['admin_1', 'user_1'] }))).toBe(true);
    expect(canAct(makeMe({ permissions: ['user_1'] }))).toBe(false);
  });

  it('is true for the barber, and not for the vice approver of the barber bookings, for whom no appointment waits', () => {
    expect([['barber_5'], ['vice_approver_5'], ['vice_approver_5', 'vice_approver_1']].map((permissions) => canAct(makeMe({ permissions })))).toEqual([true, false, true]);
    const handles = (permissions, type) => handlesType(makeMe({ permissions }), type);
    expect([handles(['barber_5'], 5), handles(['vice_approver_5'], 5), handles(['vice_approver_5', 'approver_5'], 5), handles(['barber_5'], 1)]).toEqual([true, false, true, false]);
    expect(handlesType(makeMe({ is_super_admin: true }), 5)).toBe(true);
  });

  it('gives the barber the queue and the settings of the barber bookings, and their vice approver the settings alone', () => {
    const barber = makeMe({ is_handler_only: true, permissions: ['barber_5'], caps: ['dashboard.view'] });
    expect([labels(barber), viceApprovedCampTypeIds(barber), hasOwnQueue(barber)]).toEqual([['start', 'home', 'requests', 'domains'], [5], true]);
    expect(requestsHref(barber)).toContain('view=mine');
    const vice = makeMe({ permissions: ['vice_approver_5'], caps: ['dashboard.view'] });
    expect([labels(vice), viceApprovedCampTypeIds(vice), hasOwnQueue(vice)]).toEqual([['start', 'home', 'requests', 'domains'], [5], false]);
    expect(requestsHref(vice)).toBe('/requests?view=open');
    expect(buildNav(vice).find((entry) => entry.id === 'requests').counter).toBeUndefined();
  });
});

describe('the רמ"ד תו"ב who only looks (control_officer)', () => {
  const viewer = makeMe({ roles: ['control_officer'], permissions: ['control_officer_1', 'control_officer_2', 'user_1'], managed_booking_types: [1, 2], dashboard_booking_types: [1, 2], viewed_booking_types: [1, 2], caps: ['dashboard.view'] });

  it('never acts: no queue of their own, no service domains, and the requests open on the open ones', () => {
    expect([canAct(viewer), hasOwnQueue(viewer), canOpenDomains(viewer), handlesType(viewer, 1), leadsType(viewer, 1)]).toEqual([false, false, false, false, false]);
    expect(labels(viewer)).toEqual(['start', 'home', 'requests']);
    expect(requestsHref(viewer)).toBe('/requests?view=open');
    expect(buildNav(viewer).find((entry) => entry.id === 'requests').counter).toBeUndefined();
    expect(homeKind(viewer)).toBe('tiles');
  });

  it('keeps the queue of a person who also handles another type, and only for that type', () => {
    const mixed = makeMe({ permissions: ['control_officer_1', 'transportation_control_officer_8'], managed_booking_types: [1, 8], viewed_booking_types: [1], caps: ['dashboard.view'] });
    expect([canAct(mixed), handlesType(mixed, 8), handlesType(mixed, 1)]).toEqual([true, true, false]);
    expect(requestsHref(mixed)).toContain('view=mine');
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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { http } from '@/lib/api/client';
import { enterTutorialMode, exitTutorialMode } from '@/lib/tutorialMode';
import { settingsOf } from './configFixtures';
import { createTutorialAdapter, createTutorialDb, HANDLING, NEXT, restoreDb, routeRequest, snapshotDb, tutorialUuid } from './fixtures';
import { backFrom, closeOverlays, isReconciling, openerOf, routeAt, sameRoute, undoNeeded } from './reconcile';
import { isTopicType } from '@/lib/topicTypes';
import { advance, canRequest, domainFor, handlingRole, navHas, TUTORIALS, tutorialsFor } from './tutorials';
import { allowedTarget, heldPress, isPress } from './useTourInput';

const makeMe = (over = {}) => ({ user: { uuid: 'u1' }, permissions: [], capabilities: {}, is_super_admin: false, is_admin: false, is_handler_only: false, ...over });
const SUPER = makeMe({ is_super_admin: true, capabilities: { 'dashboard.view': true, 'reports.view': true, 'users.manage': true, 'config.global': true, 'audit.view': true, 'sync.view': true } });
const ids = (me) => tutorialsFor(me).map((tutorial) => tutorial.id);
const MANAGE_ONLY_SUPER = ['org', 'ranks', 'audit', 'sync', 'hatch', 'vatican'];

describe('round 2: who sees which tutorial', () => {
  it('a plain requester sees no management tutorial', () => {
    for (const id of ['users', 'domains', 'reports', ...MANAGE_ONLY_SUPER]) expect(ids(makeMe())).not.toContain(id);
  });
  it('each management tutorial follows the menu exactly', () => {
    for (const me of [makeMe(), makeMe({ permissions: ['approver_3'] }), makeMe({ permissions: ['admin_3'] }), makeMe({ is_admin: true, capabilities: { 'users.manage': true, 'reports.view': true } }), SUPER]) {
      const shown = ids(me);
      expect(shown.includes('users')).toBe(navHas(me, 'users'));
      expect(shown.includes('domains')).toBe(navHas(me, 'domains'));
      expect(shown.includes('reports')).toBe(navHas(me, 'reports'));
    }
  });
  it('the super-admin screens are offered to the super admin only', () => {
    for (const id of MANAGE_ONLY_SUPER) expect(ids(SUPER)).toContain(id);
    const admin = makeMe({ is_admin: true, permissions: ['admin_3'] });
    for (const id of MANAGE_ONLY_SUPER) expect(ids(admin)).not.toContain(id);
  });
  it('a requester-only profile has no management tutorial', () => {
    expect(ids(makeMe({ requesterOnly: true, is_super_admin: true }))).toEqual(['welcome', 'open-request']);
  });
  it('every tutorial has a group the picker knows', () => {
    for (const tutorial of TUTORIALS) expect(['daily', 'manage']).toContain(tutorial.group);
  });
});

describe('step declarations', () => {
  const all = TUTORIALS.map((tutorial) => [tutorial.id, tutorial.steps(SUPER)]);
  it.each(all)('%s: every click step has a target, the first step a route, and no step starts inside something unopened', (id, steps) => {
    const tutorial = TUTORIALS.find((item) => item.id === id);
    if (tutorial.data) expect(steps[0].route).toBeTruthy();
    expect(steps[0].after).toBeFalsy();
    steps.forEach((step, index) => {
      if (step.click) expect(step.target).toBeTruthy();
      expect(step.text).toBeTruthy();
      // a step inside a dialog follows a click (or another step in that dialog)
      if (step.modal) expect(steps[index - 1].click || steps[index - 1].modal).toBeTruthy();
      // going back never lands inside a dialog or a summary
      if (index > 0) expect(steps[backFrom(steps, index)].after).toBeFalsy();
      expect(steps[openerOf(steps, index)].after).toBeFalsy();
    });
  });
  it('the Vatican users step says in so many words that a real pull deletes people', () => {
    const steps = TUTORIALS.find((item) => item.id === 'vatican').steps(SUPER);
    expect(steps.some((step) => /מוחקת לצמיתות/.test(step.text))).toBe(true);
    expect(steps.at(-1).target).toBe('confirm-cancel');
  });
});

describe('reconcile helpers', () => {
  const steps = [{ route: '/a' }, { target: 'x', click: true }, { target: 'd', modal: true, after: true }, { target: 'e', click: true, modal: true, after: true }, { route: '/b?q=1&r=2' }, { keepRoute: true }, {}];
  it('a step inherits the route before it; keepRoute ends that', () => {
    expect(routeAt(steps, 3)).toBe('/a');
    expect(routeAt(steps, 4)).toBe('/b?q=1&r=2');
    expect(routeAt(steps, 6)).toBe(null);
  });
  it('compares query strings in any order', () => {
    expect(sameRoute('/b?r=2&q=1', '/b?q=1&r=2')).toBe(true);
    expect(sameRoute('/b?q=1', '/b?q=1&r=2')).toBe(false);
  });
  it('back skips the steps inside a dialog, to the click that opens it', () => {
    expect(backFrom(steps, 4)).toBe(1);
    expect(backFrom(steps, 3)).toBe(1);
    expect(openerOf(steps, 3)).toBe(1);
  });
  it('closes the top dialog first: discard-confirm yes, a form through cancel, anything else through a marked Escape', async () => {
    vi.useFakeTimers();
    const log = [];
    const modals = [];
    const node = (name, text = '') => {
      const buttons = {};
      const modal = {
        textContent: text,
        querySelector: (selector) => {
          for (const key of Object.keys(buttons)) if (selector.includes(`"${key}"`)) return buttons[key];
          return null;
        },
        dispatchEvent: (event) => {
          log.push(`${name}:${event.key}:${event.tutorialReconcile}:${isReconciling()}`);
          modals.splice(modals.indexOf(modal), 1);
        },
      };
      const button = (key) => ({ disabled: false, click: () => { log.push(`${name}:${key}:${isReconciling()}`); modals.splice(modals.indexOf(modal), 1); } });
      return { modal, add: (key) => { buttons[key] = button(key); } };
    };
    const plain = node('plain');
    const form = node('form');
    form.add('dialog-cancel');
    const discard = node('discard', 'סגירה בלי שמירה?');
    discard.add('confirm-ok');
    modals.push(plain.modal, form.modal, discard.modal);
    const doc = { querySelectorAll: () => [...modals], querySelector: () => modals[0] ?? null };
    const done = closeOverlays(doc);
    await vi.runAllTimersAsync();
    expect(await done).toBe(true);
    expect(log).toEqual(['discard:confirm-ok:true', 'form:dialog-cancel:true', 'plain:Escape:true:true']);
    vi.useRealTimers();
  });
});

describe('input guard', () => {
  const tree = (name, children = []) => {
    const node = { nodeType: 1, name, children, parent: null };
    for (const child of children) child.parent = node;
    node.contains = (other) => {
      for (let at = other; at; at = at.parent) if (at === node) return true;
      return false;
    };
    return node;
  };
  const bubbleButton = tree('next');
  const bubble = tree('bubble', [bubbleButton]);
  const banner = tree('banner', [tree('exit')]);
  const tour = tree('tour', [bubble, banner, tree('catch')]);
  tour.querySelector = (selector) => (selector === '.tour-bubble' ? bubble : selector === '.tour-banner' ? banner : null);
  const inner = tree('inner');
  const target = tree('target', [inner]);
  const other = tree('other');
  it('lets through the bubble, the banner and the spotlit control only', () => {
    expect(allowedTarget(bubbleButton, target, tour)).toBe(true);
    expect(allowedTarget(banner.children[0], target, tour)).toBe(true);
    expect(allowedTarget(inner, target, tour)).toBe(true);
    expect(allowedTarget(other, target, tour)).toBe(false);
    expect(allowedTarget(tour.children[2], target, tour)).toBe(false); // the dim panels take the click and drop it
  });
  it('a footer of buttons is pressed on a button of it only; any other control anywhere on it', () => {
    const inButton = Object.assign(tree('label'), { closest: () => ({}) });
    const empty = Object.assign(tree('space'), { closest: () => null });
    const footer = tree('footer', [inButton, empty]);
    expect(isPress({ click: true, buttons: true }, footer, inButton)).toBe(true);
    expect(isPress({ click: true, buttons: true }, footer, empty)).toBe(false);
    expect(isPress({ click: true, buttons: true }, footer, Object.assign(footer, { closest: () => null }))).toBe(false);
    expect(isPress({ click: true }, footer, empty)).toBe(true);
    expect(isPress({}, footer, inButton)).toBe(false);
    for (const tutorial of TUTORIALS) for (const item of tutorial.steps(SUPER)) if (item.click && /footer/.test(item.target)) expect(item.buttons).toBe(true);
  });
  it('a held Enter or space presses once; held keys still type', () => {
    const on = (field) => ({ matches: () => field });
    expect(heldPress({ key: 'Enter', repeat: true, target: on(false) })).toBe(true);
    expect(heldPress({ key: ' ', repeat: true, target: on(false) })).toBe(true);
    expect(heldPress({ key: 'Enter', repeat: false, target: on(false) })).toBe(false);
    expect(heldPress({ key: ' ', repeat: true, target: on(true) })).toBe(false);
    expect(heldPress({ key: 'ArrowDown', repeat: true, target: on(false) })).toBe(false);
  });
  it('on a step that is only read, the control itself is closed too', () => {
    expect(allowedTarget(inner, null, tour)).toBe(false);
  });
});

/** A tour driven like TutorialsHost does it: a snapshot of the dummy data per entered step, restored on going back. */
function simulate(steps, db) {
  const snaps = new Map();
  let index = 0;
  let moved = -1;
  const enter = () => {
    if (!snaps.has(index)) snaps.set(index, snapshotDb(db));
  };
  enter();
  const move = (next) => {
    if (next < index) {
      if (undoNeeded(steps, index, next)) restoreDb(db, snaps.get(next));
      for (const key of [...snaps.keys()]) if (key > next) snaps.delete(key);
    }
    index = next;
    enter();
  };
  const send = (event) => {
    if (moved === index) return index;
    const next = advance(steps, index, event);
    if (next === index || next === 'done') return next;
    moved = index;
    move(next);
    moved = -1;
    return index;
  };
  return { send, get index() { return index; } };
}

describe('sequences', () => {
  const steps = TUTORIALS.find((tutorial) => tutorial.id === 'close-request').steps(SUPER);
  const click = (tour, target) => tour.send({ type: 'click', target });
  const status = (db) => routeRequest(db, { method: 'get', url: `/bookings-approver-management/bookings/${tutorialUuid(1)}` }).data.data.status_id;
  const write = (db, id) => routeRequest(db, { method: 'post', url: `/bookings-approver-management/bookings/${tutorialUuid(1)}/status`, data: { status_id: id } });

  it('next, back, next: the dummy data is back as it was when the step was first entered', () => {
    const db = createTutorialDb({ flow: 'close' });
    const before = status(db);
    const tour = simulate(steps, db);
    tour.send({ type: 'next' });
    click(tour, steps[1].target);
    click(tour, 'drawer-act-19');
    expect(tour.index).toBe(3);
    write(db, 19); // what the dialog's submit does
    click(tour, 'dialog-submit');
    expect(status(db)).toBe(19);
    tour.send({ type: 'back' }); // passes over the dialog step, to the button that opens it
    expect(tour.index).toBe(2);
    expect(status(db)).toBe(before);
    click(tour, 'drawer-act-19');
    write(db, 19);
    click(tour, 'dialog-submit');
    expect(status(db)).toBe(19);
    expect(tour.index).toBe(4);
  });
  it('back over steps that are only read keeps what was done, also when it landed after the step was entered', () => {
    const db = createTutorialDb({ flow: 'close' });
    const tour = simulate(steps, db);
    tour.send({ type: 'next' });
    click(tour, steps[1].target);
    click(tour, 'drawer-act-19');
    click(tour, 'dialog-submit');
    expect(tour.index).toBe(4);
    write(db, 19); // the undo toast ran out only now
    tour.send({ type: 'next' });
    tour.send({ type: 'back' });
    expect(tour.index).toBe(4);
    expect(status(db)).toBe(19);
  });
  it('a click elsewhere, a "next" on a click step and a double click do not move or skip', () => {
    const tour = simulate(steps, createTutorialDb({ flow: 'close' }));
    tour.send({ type: 'next' });
    expect(tour.index).toBe(1);
    click(tour, 'drawer-act-5');
    tour.send({ type: 'next' });
    expect(tour.index).toBe(1);
    click(tour, steps[1].target);
    click(tour, steps[1].target); // the second press lands on step 2, whose target is another one
    expect(tour.index).toBe(2);
  });
  it('every tutorial walks forward to its end and back to its start', () => {
    for (const tutorial of TUTORIALS) {
      const all = tutorial.steps(SUPER);
      const tour = simulate(all, createTutorialDb({ flow: tutorial.data ?? 'approve' }));
      let guard = 0;
      while (guard++ < 100) {
        const step = all[tour.index];
        const result = step.click ? click(tour, step.target) : tour.send({ type: 'next' });
        if (result === 'done') break;
      }
      expect(guard).toBeLessThan(100);
      while (tour.index > 0) tour.send({ type: 'back' });
      expect(tour.index).toBe(0);
    }
  });
});

describe('the requests report of the tour', () => {
  const FILTERS = { statuses: '5', stage: 'closed', types: '3', to_created_at: '2026-11-30' };
  it.each([
    ...Object.entries(FILTERS).map(([name, value]) => [name, { [name]: value }]),
    ['all together', FILTERS],
  ])('shows every dummy booking whatever the screen is still filtered by: %s', (_name, params) => {
    const db = createTutorialDb();
    const { data } = routeRequest(db, { url: '/bookings-admin-management/bookings-report', params });
    expect(data.data.map((row) => row.uuid)).toEqual(db.bookings.map((row) => row.uuid));
    expect(data.data).toHaveLength(3);
    expect(data.meta.total).toBe(3);
  });
});

describe('the network guard, round 2', () => {
  const network = vi.fn(async (config) => ({ data: { data: 'real' }, status: 200, statusText: 'OK', headers: {}, config }));
  beforeEach(() => {
    network.mockClear();
    http.defaults.adapter = network;
  });
  afterEach(() => exitTutorialMode());

  it('answers the management screens locally and never sends their writes', async () => {
    const db = createTutorialDb({ flow: 'admin', typeId: 3, departments: [{ id: 7, name: 'מחלקה' }], newUserDepartment: 'מחלקה' });
    enterTutorialMode(createTutorialAdapter(db, { delay: 0 }));
    const people = await http.get('/bookings-admin-management/get-approvers', { params: { identifier: '' } });
    expect(people.data.data.length).toBe(3);
    for (const person of people.data.data) expect(JSON.stringify(person)).not.toMatch(/05\d{8}/);
    const lookup = await http.get('/users/lookup-vatican', { params: { personal_number: '0000099' } });
    expect(lookup.data.data.personal_number).toBe('0000099');
    await http.post('/users', { personal_number: '0000099' });
    await http.post('/bookings-super-admin-management/vatican/sync-units');
    await http.post('/bookings-super-admin-management/vatican/sync-users/preview');
    await http.post('/bookings-super-admin-management/sync/run');
    await http.post('/bookings-super-admin-management/digital-hatch/export-bookings');
    await http.get('/bookings-super-admin-management/audit/verify');
    await http.get('/bookings-admin-management/bookings-report');
    // everything the permissions window reads
    const { uuid } = people.data.data[0];
    for (const url of [`/bookings-admin-management/get-approver-permissions/${uuid}`, `/bookings-super-admin-management/get-admin-permissions/${uuid}`, '/bookings-super-admin-management/unit-roles/options', `/bookings-super-admin-management/users/${uuid}/unit-roles`]) {
      expect((await http.get(url)).status).toBe(200);
    }
    await http.put(`/users/${people.data.data[0].uuid}/department`, { department_id: 7 });
    expect(network).not.toHaveBeenCalled();
  });
  it('answers configuration from dummy data too: domain settings, targets, units, ranks; a target edit stays in the dummy world', async () => {
    enterTutorialMode(createTutorialAdapter(createTutorialDb({ flow: 'admin', typeId: 3, unitId: 4, unitName: 'יחידה', departments: [{ id: 7, name: 'מחלקה' }], typeIds: [3, 20] }), { delay: 0 }));
    const regular = (await http.get('/bookings-approver-management/settings/4/3')).data.data;
    expect(regular.managers.some((manager) => manager.roles.includes('admin'))).toBe(true);
    expect(regular.form_fields).toEqual([]);
    const topic = (await http.get('/bookings-approver-management/settings/4/20')).data.data;
    expect(topic.form_fields.length).toBeGreaterThan(0);
    expect(topic.options.every((option) => topic.form_fields.some((item) => item.id === option.form_field_id))).toBe(true);
    expect((await http.get('/bookings-admin-management/targets')).data.data).toContainEqual({ booking_type_id: 3, target_hours: 72, warn_ratio: 0.8 });
    await http.put('/bookings-admin-management/targets', { booking_type_id: 3, target_hours: 48, warn_ratio: 0.75 });
    expect((await http.get('/bookings-admin-management/targets')).data.data).toContainEqual({ booking_type_id: 3, target_hours: 48, warn_ratio: 0.75 });
    const units = (await http.get('/bookings-super-admin-management/org')).data.data;
    expect(units[0]).toMatchObject({ id: 4, name: 'יחידה', departments: [{ id: 7, name: 'מחלקה', is_active: true }] });
    expect((await http.get('/bookings-super-admin-management/org/ranks')).data.data.length).toBeGreaterThan(0);
    expect((await http.get('/bookings-super-admin-management/org/vatican-units')).data.data.length).toBeGreaterThan(0);
    expect((await http.get('/requester/ranks')).data.data[0]).toEqual({ id: expect.any(Number), name: expect.any(String) });
    expect(settingsOf(20).managers.every((manager) => !/\d{7}/.test(manager.full_name))).toBe(true);
    expect(network).not.toHaveBeenCalled();
  });
});

describe('texts and answers match the real screens', () => {
  it('only the super admin edits a user or adds one; anyone else looks at the details', () => {
    const users = TUTORIALS.find((tutorial) => tutorial.id === 'users');
    const targets = (me) => users.steps(me).map((step) => step.target);
    expect(targets(SUPER)).toEqual(expect.arrayContaining(['department-field', 'dialog-submit', 'new-user']));
    for (const target of ['department-field', 'dialog-submit', 'new-user']) expect(targets(makeMe({ is_admin: true }))).not.toContain(target);
  });
  it('the users preview and a repeated pull answer what the Vatican screen reads', () => {
    const db = createTutorialDb({ flow: 'admin', typeIds: [] });
    const post = (url) => routeRequest(db, { method: 'post', url: `/bookings-super-admin-management/vatican/${url}` }).data;
    expect(post('sync-users/preview').data).toEqual({ created: expect.any(Number), existing: expect.any(Number), kept_with_role: expect.any(Number), skipped: expect.any(Number), deleted: expect.any(Number), deleted_bookings: expect.any(Number) });
    const before = snapshotDb(db);
    const first = post('sync-units').run.id;
    restoreDb(db, before);
    expect(post('sync-units').run.id).not.toBe(first); // the screen ignores an id it already showed
    expect(db.config.units[0].booking_type_ids.length).toBeGreaterThan(0); // else the users row offers "types", not the pull
  });
  it('the new-user lookup names the unit its department belongs to', () => {
    const db = createTutorialDb({ flow: 'admin', newUserUnit: { id: 4, name: 'יחידה' }, newUserDepartment: 'מחלקה' });
    const { data } = routeRequest(db, { method: 'get', url: '/users/lookup-vatican', params: { personal_number: '0000099' } }).data;
    expect(data).toMatchObject({ department: 'מחלקה', system_unit: { in_system: true, id: 4 } });
  });
});

describe('permission matrix: nobody gets a tutorial, a screen or an action the real site would not give them', () => {
  const ROLES = ['admin', 'admin_ict', 'admin_infosec', 'approver', 'vice_approver', 'transportation_control_officer', 'out_unit_food_control_officer', 'in_unit_food_control_officer', 'infosec_officer', 'ict_handler', 'interview_coordinator'];
  const TYPES = [3, 20, 14]; // a regular domain, an ICT one, an infosec one
  const CAPS = ['dashboard.view', 'reports.view', 'users.manage', 'config.global', 'audit.view', 'sync.view', 'sync.operate', 'targets.manage'];
  const people = [];
  const base = { user: { uuid: 'u1', unit_id: 4 }, permissions: [], capabilities: {}, is_super_admin: false, is_admin: false, is_ict_admin: false, is_infosec_admin: false, is_handler_only: false, managed_booking_types: [3], route_owner_booking_types: [] };
  for (const capsOn of [false, true]) {
    const capabilities = Object.fromEntries(CAPS.map((cap) => [cap, capsOn]));
    people.push({ ...base, capabilities }, { ...base, capabilities, is_super_admin: true }, { ...base, capabilities, is_handler_only: true });
    people.push({ ...base, capabilities, requesterOnly: true }, { ...base, capabilities, is_admin: true }, { ...base, capabilities, is_ict_admin: true }, { ...base, capabilities, is_infosec_admin: true });
    people.push({ ...base, capabilities, route_owner_booking_types: [20], permissions: ['ict_handler_20'] }, { ...base, capabilities, view_as: { role: 'approver' }, permissions: ['approver_3'] });
    for (const role of ROLES) for (const type of TYPES) people.push({ ...base, capabilities, permissions: [`${role}_${type}`] });
  }
  const SCREEN = [
    [/^\/manage\/settings\//, 'domains'], [/^\/manage\/domains/, 'domains'], [/^\/manage\/users/, 'users'], [/^\/manage\/org/, 'org'], [/^\/manage\/ranks/, 'ranks'],
    [/^\/manage\/hatch/, 'hatch'], [/^\/manage\/vatican-sync/, 'vatican-sync'], [/^\/reports/, 'reports'], [/^\/audit/, 'audit'], [/^\/sync/, 'sync'], [/^\/requests/, 'requests'], [/^\/(\?|$)/, 'start'],
  ];
  const screenOf = (route) => SCREEN.find(([pattern]) => pattern.test(route))?.[1];
  const reachable = (me, route) => (me.requesterOnly ? screenOf(route) === 'start' : navHas(me, screenOf(route)) || (screenOf(route) === 'start' && canRequest(me)));
  const acts = (steps) => steps.map((step) => /^drawer-act-(\d+)$/.exec(step.target ?? '')).filter(Boolean).map((match) => Number(match[1]));
  const ids = (list) => list.map((action) => action.status_id);

  it.each(people.map((me, index) => [index, me]))('person %i', (index, me) => {
    for (const tutorial of tutorialsFor(me)) {
      const steps = tutorial.steps(me);
      steps.forEach((step, at) => {
        const route = routeAt(steps, at);
        if (route) expect(reachable(me, route), `${tutorial.id} step ${at}: ${route}`).toBe(true);
      });
      if (tutorial.id === 'handle-request') {
        const role = handlingRole(me);
        const offered = [...ids(HANDLING[role].actions), ...Object.values(NEXT).flat().map((action) => action.status_id)];
        for (const status of acts(steps)) expect(offered, `${tutorial.id}: ${status} for ${role}`).toContain(status);
        // only real approvers see approve / reject
        if (acts(steps).includes(17)) expect(role).toBe('approver');
        for (const permission of me.permissions) if (/^(ict_handler|interview_coordinator|infosec_officer)_/.test(permission) && me.permissions.length === 1) expect(acts(steps)).not.toContain(17);
      }
      if (tutorial.id === 'close-request') for (const status of acts(steps)) expect(ids(HANDLING.close.actions)).toContain(status);
      if (tutorial.id === 'domains') {
        const domain = domainFor(me);
        const targets = steps.map((step) => step.target);
        if (targets.includes('tab-form')) expect(isTopicType(domain.type) && (me.is_super_admin || me.route_owner_booking_types.includes(domain.type))).toBe(true);
        if (targets.includes('tab-target')) expect(!isTopicType(domain.type) && (me.is_super_admin || me.permissions.includes(`admin_${domain.type}`))).toBe(true);
        if (targets.includes('target-edit')) expect(me.capabilities['targets.manage']).toBe(true);
      }
      if (tutorial.id === 'sync' && !me.capabilities['sync.operate']) expect(steps.map((step) => step.target)).not.toContain('sync-run');
    }
  });
});

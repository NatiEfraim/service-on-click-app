import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { http } from '@/lib/api/client';
import { enterTutorialMode, exitTutorialMode } from '@/lib/tutorialMode';
import { isPassthrough } from './adminFixtures';
import { createTutorialAdapter, createTutorialDb, restoreDb, routeRequest, snapshotDb, tutorialUuid } from './fixtures';
import { backFrom, closeOverlays, isReconciling, openerOf, routeAt, sameRoute } from './reconcile';
import { advance, navHas, TUTORIALS, tutorialsFor } from './tutorials';
import { allowedTarget } from './useTourInput';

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
      restoreDb(db, snaps.get(next));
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
    await http.put(`/users/${people.data.data[0].uuid}/department`, { department_id: 7 });
    expect(network).not.toHaveBeenCalled();
  });
  it('lets only real read-only configuration GETs through, never a write to them', async () => {
    enterTutorialMode(createTutorialAdapter(createTutorialDb({ flow: 'admin' }), { delay: 0 }));
    await http.get('/bookings-admin-management/targets');
    expect(network).toHaveBeenCalledTimes(1);
    await http.put('/bookings-admin-management/targets', {});
    await http.post('/bookings-super-admin-management/org', {});
    expect(network).toHaveBeenCalledTimes(1);
    expect(isPassthrough('post', '/bookings-admin-management/targets')).toBe(false);
    expect(isPassthrough('get', '/bookings-admin-management/get-approvers')).toBe(false);
  });
});

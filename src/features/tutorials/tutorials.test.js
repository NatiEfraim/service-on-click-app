import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { http } from '@/lib/api/client';
import { enterTutorialMode, exitTutorialMode } from '@/lib/tutorialMode';
import { createTutorialAdapter, createTutorialDb, REQUEST_TYPE_ID, routeRequest, tutorialUuid } from './fixtures';
import { placeBubble } from './placeBubble';
import { advance, targetSelector, TUTORIALS, tutorialsFor, tutorialTypeOf } from './tutorials';
import { routeAt } from './reconcile';
import { markDone, markWelcomed, progressOf, resetProgressCache } from './tutorialStore';

function makeMe(over = {}) {
  return { user: { uuid: 'u1' }, permissions: [], capabilities: {}, is_super_admin: false, is_admin: false, is_handler_only: false, ...over };
}

const ids = (me) => tutorialsFor(me).map((tutorial) => tutorial.id);

describe('tutorialsFor', () => {
  it('gives a plain requester the welcome and opening a request only', () => {
    expect(ids(makeMe())).toEqual(['welcome', 'open-request']);
  });
  it('gives an approver the handling tutorial, not closing', () => {
    expect(ids(makeMe({ permissions: ['approver_3'] }))).toEqual(['welcome', 'open-request', 'handle-request', 'domains']); // an approver opens the domains of the types he approves
  });
  it('gives a handler-only user closing, without opening requests', () => {
    expect(ids(makeMe({ is_handler_only: true }))).toEqual(['welcome', 'close-request']);
  });
  it('gives the super admin everything', () => {
    expect(ids(makeMe({ is_super_admin: true, capabilities: { 'dashboard.view': true, 'reports.view': true, 'users.manage': true, 'config.global': true, 'audit.view': true, 'sync.view': true } }))).toEqual(TUTORIALS.map((tutorial) => tutorial.id));
  });
  it('builds the welcome tour from the real menu and ends on the tutorials entry', () => {
    expect(TUTORIALS[0].steps(makeMe()).map((step) => step.target)).toEqual(['.topbar .brand', 'nav-start', 'nav-requests', 'nav-tutorials']);
  });
  it('gives a requester-only profile the requester menu tour and opening a request', () => {
    const me = makeMe({ requesterOnly: true, is_super_admin: false });
    expect(ids(me)).toEqual(['welcome', 'open-request']);
    expect(TUTORIALS[0].steps(me).map((step) => step.target)).toEqual(['.topbar .brand', 'nav-start', 'nav-mine', 'nav-tutorials']);
  });
});

describe('steps', () => {
  const steps = [{ target: null, route: '/a' }, { target: 'a', click: true }, { target: 'b' }];
  it('moves with next and back', () => {
    expect(advance(steps, 0, { type: 'next' })).toBe(1);
    expect(advance(steps, 1, { type: 'back' })).toBe(0);
    expect(advance(steps, 0, { type: 'back' })).toBe(0);
  });
  it('waits on a click step until its own target is clicked', () => {
    expect(advance(steps, 1, { type: 'next' })).toBe(1);
    expect(advance(steps, 1, { type: 'click', target: 'b' })).toBe(1);
    expect(advance(steps, 1, { type: 'click', target: 'a' })).toBe(2);
  });
  it('ignores clicks on a plain step and finishes after the last', () => {
    expect(advance(steps, 0, { type: 'click', target: 'x' })).toBe(0);
    expect(advance(steps, 2, { type: 'next' })).toBe('done');
  });
  it('keeps the last route given', () => {
    expect(routeAt(steps, 2)).toBe('/a');
  });
  it('reads a bare key as a data-tour target and leaves selectors alone', () => {
    expect(targetSelector('route')).toBe('[data-tour="route"]');
    expect(targetSelector('.rq-send')).toBe('.rq-send');
  });
  it('every click step in the real tutorials has a target, and every data tutorial starts on a route', () => {
    const me = makeMe({ is_super_admin: true });
    for (const tutorial of TUTORIALS) {
      const all = tutorial.steps(me);
      for (const step of all) if (step.click) expect(step.target).toBeTruthy();
      if (tutorial.data) expect(all[0].route).toBeTruthy();
    }
  });
});

describe('fixtures', () => {
  it('answers the requests list, a booking, and the requester screens from dummy data', () => {
    const db = createTutorialDb({ flow: 'approve', typeId: 3 });
    const list = routeRequest(db, { method: 'get', url: '/bookings-approver-management/bookings' });
    expect(list.data.data).toHaveLength(3);
    expect(list.data.data[0].uuid.startsWith('ffffffff-')).toBe(true);
    expect(routeRequest(db, { method: 'get', url: `/bookings-approver-management/bookings/${tutorialUuid(1)}` }).data.data.history.length).toBeGreaterThan(0);
    expect(routeRequest(db, { method: 'get', url: '/requester/catalog' }).data.data.topics[0].groups[0].booking_types[0].id).toBe(REQUEST_TYPE_ID);
    expect(routeRequest(db, { method: 'get', url: `/requester/form/${REQUEST_TYPE_ID}` }).data.data.length).toBeGreaterThan(0);
    expect(routeRequest(db, { method: 'get', url: '/something/else' }).status).toBe(200);
    expect(routeRequest(db, { method: 'get', url: '/requester/counters' }).data.data).toEqual({ open: 2, action: 1, handling: 1, done: 1 });
    expect(routeRequest(createTutorialDb({ userName: 'דנה' }), { method: 'get', url: '/user' }).data.data.name).toBe('דנה');
  });
  it('applies a status change to the dummy booking only', () => {
    const db = createTutorialDb({ flow: 'close' });
    routeRequest(db, { method: 'post', url: `/bookings-approver-management/bookings/${tutorialUuid(1)}/status`, data: JSON.stringify({ status_id: 19 }) });
    expect(db.bookings[0].status_id).toBe(19);
    expect(db.bookings[0].actions.map((item) => item.status_id)).toEqual([8, 5, 7]);
    routeRequest(db, { method: 'post', url: `/bookings-approver-management/bookings/${tutorialUuid(1)}/status`, data: { status_id: 5 } });
    expect(db.bookings[0].stage).toBe('closed');
    expect(routeRequest(db, { method: 'get', url: '/bookings-approver-management/bookings' }).data.data).toHaveLength(2);
  });
  it('makes a sent request show up in my requests', () => {
    const db = createTutorialDb();
    const made = routeRequest(db, { method: 'post', url: `/bookings/${REQUEST_TYPE_ID}` });
    expect(routeRequest(db, { method: 'get', url: '/bookings/my-bookings' }).data.data[0].serial_number).toBe(made.data.data.serial_number);
  });
});

describe('the network guard', () => {
  const network = vi.fn(async (config) => ({ data: { data: 'real' }, status: 200, statusText: 'OK', headers: {}, config }));
  beforeEach(() => {
    network.mockClear();
    http.defaults.adapter = network;
  });
  afterEach(() => exitTutorialMode());

  it('sends nothing at all in tutorial mode: reads and writes are answered locally', async () => {
    enterTutorialMode(createTutorialAdapter(createTutorialDb(), { delay: 0 }));
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) await http.request({ method, url: '/bookings-approver-management/anything' });
    const written = await http.post(`/bookings-approver-management/bookings/${tutorialUuid(1)}/status`, { status_id: 17 });
    expect(written.data.message).toContain('הדרכה');
    expect(network).not.toHaveBeenCalled();
  });
  it('outside tutorial mode refuses any request about a dummy booking, and lets real ones through', async () => {
    await expect(http.post(`/bookings-approver-management/bookings/${tutorialUuid(1)}/status`, {})).rejects.toMatchObject({ status: 0 });
    await expect(http.post('/bookings-approver-management/bulk', { uuids: [tutorialUuid(2)] })).rejects.toMatchObject({ status: 0 });
    expect(network).not.toHaveBeenCalled();
    expect((await http.get('/real')).data.data).toBe('real');
    expect(network).toHaveBeenCalledTimes(1);
  });
});

describe('placeBubble', () => {
  const view = { w: 1000, h: 600 };
  const size = { w: 320, h: 140 };
  it('goes under the target when it fits', () => {
    expect(placeBubble({ top: 50, bottom: 90, left: 400, right: 500, width: 100, height: 40 }, size, view).top).toBe(110);
  });
  it('goes beside a tall target and stays inside the window', () => {
    const at = placeBubble({ top: 20, bottom: 580, left: 600, right: 980, width: 380, height: 560 }, size, view);
    expect(at.left).toBeGreaterThanOrEqual(12);
    expect(at.left + size.w).toBeLessThanOrEqual(600);
    expect(at.top).toBeGreaterThanOrEqual(12);
    expect(at.top + size.h).toBeLessThanOrEqual(588);
  });
  it('centres without a target', () => {
    expect(placeBubble(null, size, view)).toMatchObject({ top: 230, left: 340 });
  });
});

describe('progress storage', () => {
  beforeEach(() => {
    const store = new Map();
    globalThis.window = { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) } };
    resetProgressCache();
  });
  it('starts unwelcomed and keeps flags per user', () => {
    expect(progressOf('u1')).toEqual({ welcomed: false, done: [] });
    markWelcomed('u1');
    markDone('u1', 'open-request');
    markDone('u1', 'open-request');
    resetProgressCache();
    expect(progressOf('u1')).toEqual({ welcomed: true, done: ['open-request'] });
    expect(progressOf('u2')).toEqual({ welcomed: false, done: [] });
  });
});

describe('tutorialTypeOf', () => {
  const types = [{ id: 1 }, { id: 14 }, { id: 20 }, { id: 15 }];
  it('picks a domain that fits the handling role', () => {
    expect(tutorialTypeOf({ permissions: ['ict_handler_20'], managed_booking_types: [] }, types).id).toBe(20);
    expect(tutorialTypeOf({ permissions: ['interview_coordinator_14'], managed_booking_types: [1] }, types).id).toBe(14);
    expect(tutorialTypeOf({ permissions: ['infosec_officer_15'], managed_booking_types: [1, 15] }, types).id).toBe(15);
    expect(tutorialTypeOf({ permissions: ['approver_1'], managed_booking_types: [1, 20] }, types).id).toBe(1);
  });
});

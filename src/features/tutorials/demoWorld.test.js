import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pending = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/undoable', () => ({ undoPending: () => pending.on, dropTutorialUndoables: vi.fn() }));

import { exitTutorialMode, isTutorialMode, TUTORIAL_ID_MARK, tutorialAdapter } from '@/lib/tutorialMode';
import { figuresOf } from '@/features/dashboard/statistics';
import { createDemoWorld } from './demoWorld';
import { createTutorialAdapter, createTutorialDb, routeRequest } from './fixtures';

const ME = { user: { uuid: 'real' } };
const CATALOG = { booking_types: [{ id: 5 }], units: [{ id: 2 }] };
const PATHS = { me: '/bookings-approver-management/me', catalog: '/bookings-approver-management/catalog' };

let client;
let server; // the real server: path -> data (a missing one fails)
let stops;

// what the app does: the dummy world's adapter while it is on, else the server
const ask = async (url) => {
  const adapter = tutorialAdapter();
  if (adapter) return (await adapter({ method: 'get', url })).data.data;
  if (!(url in server)) throw new Error(`no answer: ${url}`);
  return server[url];
};
const onScreen = (queryKey, url, options = {}) => {
  const observer = new QueryObserver(client, { queryKey, queryFn: () => ask(url), ...options });
  stops.push(observer.subscribe(() => {}));
  return observer;
};
const flush = () => new Promise((resolve) => setTimeout(resolve, 20));
const enter = (demo, options) => demo.enter((session) => createTutorialAdapter(Object.assign(createTutorialDb(), { session }), { delay: 0 }), options);
const dummyLeft = () => JSON.stringify(client.getQueryCache().getAll().map((query) => query.state.data)).includes(TUTORIAL_ID_MARK);

beforeEach(async () => {
  pending.on = false;
  stops = [];
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  server = { [PATHS.me]: ME, [PATHS.catalog]: CATALOG, '/bookings-approver-management/bookings': [{ uuid: 'r1' }] };
  onScreen(['me'], PATHS.me, { staleTime: Infinity });
  onScreen(['catalog'], PATHS.catalog, { staleTime: Infinity });
  await flush();
});
afterEach(() => {
  stops.forEach((stop) => stop());
  exitTutorialMode();
  client.clear();
});

describe('the session stays real', () => {
  it('a screen that refetches the user or the catalog during a tour gets the real ones back', async () => {
    const demo = createDemoWorld(client);
    expect(await enter(demo)).toBe(true);
    await client.invalidateQueries({ queryKey: ['catalog'] });
    await client.invalidateQueries({ queryKey: ['me'] });
    expect(client.getQueryData(['catalog'])).toEqual(CATALOG);
    expect(client.getQueryData(['me'])).toEqual(ME);
    await demo.leave();
    expect(client.getQueryData(['catalog'])).toEqual(CATALOG);
  });
  it('is put back on exit, whatever took its place', async () => {
    const demo = createDemoWorld(client);
    await enter(demo);
    client.setQueryData(['catalog'], []);
    await demo.leave();
    expect(client.getQueryData(['catalog'])).toEqual(CATALOG);
  });
  it('is never answered with an empty list when it is not known', () => {
    expect(routeRequest(createTutorialDb(), { url: PATHS.catalog }).status).toBe(503);
    expect(routeRequest(createTutorialDb(), { url: '/user' }).status).toBe(200);
  });
});

describe('nothing dummy is left', () => {
  it('answers asked for only in the tour are gone, and the real ones are back', async () => {
    onScreen(['bookings', 'list'], '/bookings-approver-management/bookings');
    client.setQueryData(['org'], ['real org']);
    await flush();
    const demo = createDemoWorld(client);
    await enter(demo);
    await client.fetchQuery({ queryKey: ['users', { identifier: '0000099' }], queryFn: () => ask('/users/0000099') });
    await client.fetchQuery({ queryKey: ['org'], queryFn: () => ask('/bookings-super-admin-management/org') });
    expect(dummyLeft()).toBe(true);
    await demo.leave();
    await flush();
    expect(client.getQueryData(['bookings', 'list'])).toEqual([{ uuid: 'r1' }]);
    expect(client.getQueryData(['org'])).toEqual(['real org']);
    expect(client.getQueryCache().find({ queryKey: ['users', { identifier: '0000099' }] })).toBeUndefined();
    expect(dummyLeft()).toBe(false);
  });
  it('a screen still on view starts over, also when the server fails', async () => {
    const demo = createDemoWorld(client);
    await enter(demo);
    delete server['/bookings-approver-management/bookings'];
    const observer = onScreen(['bookings', 'list'], '/bookings-approver-management/bookings');
    await flush();
    expect(dummyLeft()).toBe(true);
    await demo.leave();
    await flush();
    expect(observer.getCurrentResult().data).toBeUndefined();
    expect(dummyLeft()).toBe(false);
  });
  it('a list on its way to a new search does not fall back to the dummy one', async () => {
    const demo = createDemoWorld(client);
    await enter(demo);
    const keep = () => ({ placeholderData: (previous) => previous }); // a new function on every render, as in the screens
    const list = onScreen(['bookings', 'list', 'a'], '/bookings-approver-management/bookings', keep());
    await flush();
    expect(JSON.stringify(list.getCurrentResult().data)).toContain(TUTORIAL_ID_MARK);
    const render = () => list.setOptions({ queryKey: ['bookings', 'list', 'b'], queryFn: () => new Promise(() => {}), ...keep() });
    render();
    await demo.leave();
    render();
    expect(JSON.stringify(list.getCurrentResult().data ?? null)).not.toContain(TUTORIAL_ID_MARK);
  });

  it('a real answer that had not come yet does not keep the dummy one', async () => {
    delete server['/bookings-approver-management/bookings'];
    onScreen(['bookings', 'list'], '/bookings-approver-management/bookings');
    await flush();
    const demo = createDemoWorld(client);
    await enter(demo);
    expect(dummyLeft()).toBe(true);
    await demo.leave();
    await flush();
    expect(dummyLeft()).toBe(false);
  });
});

describe('the way in', () => {
  it('a host that went away while it waited does not turn the dummy world on', async () => {
    let there = true;
    let done;
    void client.getMutationCache().build(client, { mutationFn: () => new Promise((resolve) => { done = resolve; }) }).execute();
    await flush();
    const entered = enter(createDemoWorld(client), { allowed: () => there });
    there = false;
    done();
    expect(await entered).toBe(false);
    expect(isTutorialMode()).toBe(false);
  });
  it('is refused while a write is still running or an action waits behind its toast', async () => {
    let done;
    void client.getMutationCache().build(client, { mutationFn: () => new Promise((resolve) => { done = resolve; }) }).execute();
    await flush();
    expect(await enter(createDemoWorld(client), { limit: 0 })).toBe(false);
    done();
    await flush();
    pending.on = true;
    expect(await enter(createDemoWorld(client))).toBe(false);
    expect(isTutorialMode()).toBe(false);
  });
  it('leaving a world that never opened changes nothing', async () => {
    await createDemoWorld(client).leave();
    expect(client.getQueryData(['me'])).toEqual(ME);
  });
});

it('the dashboards a tour can be started from get answers in their own shape', () => {
  const data = (url, params) => routeRequest(createTutorialDb(), { url, params }).data.data;
  expect(data('/bookings-admin-management/home')).toEqual({ domains: [], by_type_stage: {} });
  expect(figuresOf(data('/bookings-approver-management/statistics'), 'all')).toBeTruthy();
  expect(data('/bookings-approver-management/domain-dashboard', { types: '1,2' })).toMatchObject({ booking_type_ids: [1, 2], stages: [], trend: [], oldest: [] });
  expect(data('/bookings-approver-management/bottlenecks')).toEqual({ pools: [], handlers: [] });
  expect(data('/bookings-super-admin-management/sync/files/7001')).toEqual({ records: [] });
});

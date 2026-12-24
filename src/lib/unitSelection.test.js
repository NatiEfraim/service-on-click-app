import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { availableUnits, parseUnits, readUnits, saveUnits, scopedQuery, unitsText, unitsWithin, validSelection } from './unitSelection';

const catalog = { units: [{ id: 1, name: 'א' }, { id: 2, name: 'ב' }, { id: 3, name: 'ג' }] };
const me = (over = {}) => ({ user: { uuid: 'u', unit_id: 2, unit_name: 'ב' }, permissions: ['approver_3'], unit_roles: [], ...over });
const role = (unit_id, permissions = ['approver_3'], unit_name = `u${unit_id}`) => ({ unit_id, unit_name, department_id: null, permissions });
const ids = (units) => units.map((unit) => unit.id);

describe('availableUnits', () => {
  it('offers a super admin every unit, the own one first and marked', () => {
    expect(availableUnits(me({ is_super_admin: true, permissions: [] }), catalog)).toEqual([{ id: 2, name: 'ב', own: true }, { id: 1, name: 'א', own: false }, { id: 3, name: 'ג', own: false }]);
  });

  it('offers anyone else the units they hold roles in, once each', () => {
    expect(ids(availableUnits(me(), catalog))).toEqual([2]);
    expect(ids(availableUnits(me({ unit_roles: [role(2), role(3), role(9)] }), catalog))).toEqual([2, 3, 9]);
    expect(availableUnits(me({ unit_roles: [role(9)] }), catalog)[1].name).toBe('u9');
    expect(ids(availableUnits(me({ permissions: [], unit_roles: [role(1), role(3), role(4, [])] }), catalog))).toEqual([1, 3]);
  });

  it('names a unit by Vatican, for a super admin too, and by the site when Vatican gives no name', () => {
    const named = { units: [{ id: 1, name: 'א', vatican_name: ' ' }, { id: 2, name: 'חט"ל', vatican_name: 'חט"ל 99' }] };
    expect(availableUnits(me({ is_super_admin: true }), named).map((unit) => unit.name)).toEqual(['חט"ל 99', 'א']);
    expect(availableUnits(me({ unit_roles: [role(1)] }), named).map((unit) => unit.name)).toEqual(['חט"ל 99', 'א']);
  });

  it('offers one unit alone while viewing as a role', () => {
    expect(ids(availableUnits(me({ view_as: { role: 'approver' }, unit_roles: [role(3)] }), catalog))).toEqual([2]);
  });
});

describe('validSelection', () => {
  const units = [{ id: 1 }, { id: 2 }, { id: 3 }];
  it('drops units that are gone, and takes none or all as no choice', () => {
    expect(validSelection([3, 1, 8], units)).toEqual([1, 3]);
    expect(validSelection([8], units)).toBe(null);
    expect(validSelection([], units)).toBe(null);
    expect(validSelection([1, 2, 3], units)).toBe(null);
  });
  it('means nothing to somebody with one unit', () => expect(validSelection([1], [{ id: 1 }])).toBe(null));
});

describe('the saved choice', () => {
  let store;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('window', { localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is kept for its own user', () => {
    saveUnits('a', [1, 3]);
    expect([readUnits('a'), readUnits('b'), readUnits(null)]).toEqual(['1,3', '', '']);
    saveUnits('a', null);
    expect(store.size).toBe(0);
  });
  it('still works for the visit where storage is denied', () => {
    const denied = () => { throw new Error('denied'); };
    vi.stubGlobal('window', { localStorage: { getItem: denied, setItem: denied, removeItem: denied } });
    saveUnits('c', [2]);
    expect(readUnits('c')).toBe('2');
  });
  it('reads broken text as no choice', () => expect(parseUnits('x,,-1,2,2')).toEqual([2]));
});

describe('scopedQuery', () => {
  const options = (selected, queryFn = vi.fn()) => scopedQuery({ queryKey: ['overview'], queryFn, staleTime: 5, placeholderData: (previous) => previous }, selected);

  it('leaves the key as it was without a choice, and sends no units', () => {
    const queryFn = vi.fn();
    const all = options(null, queryFn);
    all.queryFn({ signal: 's' });
    expect(all.queryKey).toEqual(['overview']);
    expect(all.staleTime).toBe(5);
    expect(queryFn).toHaveBeenCalledWith({ signal: 's', units: undefined });
  });

  it('gives each choice its own key, under the same prefix, and sends it', () => {
    const queryFn = vi.fn();
    const some = options([1, 3], queryFn);
    some.queryFn({ pageParam: 2 });
    expect(some.queryKey[0]).toBe('overview');
    expect(some.queryKey).not.toEqual(options([1]).queryKey);
    expect(queryFn).toHaveBeenCalledWith({ pageParam: 2, units: '1,3' });
  });

  it('keeps the units before only as a placeholder until the new ones arrive', async () => {
    const client = new QueryClient();
    const at = (page, selected) => scopedQuery({ queryKey: ['list', page], queryFn: async () => `${page}:${selected}`, placeholderData: (previous) => previous }, selected);
    const observer = new QueryObserver(client, at(1, [1]));
    const stop = observer.subscribe(() => {});
    await vi.waitFor(() => expect(observer.getCurrentResult().data).toBe('1:1'));
    observer.setOptions(at(2, [1]));
    expect(observer.getCurrentResult()).toMatchObject({ data: '1:1', isPlaceholderData: true });
    await vi.waitFor(() => expect(observer.getCurrentResult().data).toBe('2:1'));
    observer.setOptions(at(2, [3]));
    expect(observer.getCurrentResult()).toMatchObject({ data: '2:1', isPlaceholderData: true });
    await vi.waitFor(() => expect(observer.getCurrentResult()).toMatchObject({ data: '2:3', isPlaceholderData: false }));
    stop();
    client.clear();
  });
});

describe('scopedQuery without a placeholder of its own', () => {
  it('keeps the data when only the units change, never when the query itself does', () => {
    const at = (type, selected) => scopedQuery({ queryKey: ['home', type], queryFn: vi.fn() }, selected);
    const before = { queryKey: at(1, [1]).queryKey };
    expect(at(1, [3]).placeholderData('old', before)).toBe('old');
    expect(at(1, null).placeholderData('old', before)).toBe('old');
    expect(at(2, [1]).placeholderData('old', before)).toBeUndefined();
    expect(at(1, [1]).placeholderData(undefined, undefined)).toBeUndefined();
  });
});

describe('unitsWithin', () => {
  it('leaves a link as it is while every unit is shown', () => expect(unitsWithin('5', null)).toEqual({ units: '5', outside: [] }));
  it('keeps what is chosen of it and names the rest', () => {
    expect(unitsWithin('1,5', [1, 3])).toEqual({ units: '1', outside: [5] });
    expect(unitsWithin('5', [1, 3])).toEqual({ units: '', outside: [5] });
    expect(unitsWithin('1', [1])).toEqual({ units: '', outside: [] });
  });
});

it('unitsText names one unit and counts several', () => {
  const [a, b] = catalog.units;
  expect([unitsText([], 3), unitsText([a], 3), unitsText([a, b], 3), unitsText(catalog.units, 3)]).toEqual(['כל היחידות', 'א', '2 יחידות', 'כל היחידות']);
});

it('prefers the choice of now over an older stored one when storage refuses to write', () => {
  let full = true;
  const store = new Map([['soc:units:full', '1']]);
  const write = (change) => { if (full) throw new Error('quota'); change(); };
  vi.stubGlobal('window', { localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => write(() => store.set(key, value)), removeItem: (key) => write(() => store.delete(key)) } });
  saveUnits('full', [2, 3]);
  expect(readUnits('full')).toBe('2,3');
  saveUnits('full', null);
  expect(readUnits('full')).toBe('');
  full = false;
  saveUnits('full', [3]);
  expect([readUnits('full'), store.get('soc:units:full')]).toEqual(['3', '3']);
  vi.unstubAllGlobals();
});

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ current: null }));
// the server render reads the server snapshot; here the browser's is wanted
vi.mock('react', async (original) => ({ ...(await original()), useSyncExternalStore: (_subscribe, read) => read() }));
vi.mock('@/providers/SessionProvider', () => ({ useSession: () => session.current }));
import { enterTutorialMode, exitTutorialMode } from './tutorialMode';
import { saveUnits } from './unitSelection';
import { useUnitSelection } from './useUnitSelection';

const role = (unit_id) => ({ unit_id, unit_name: `u${unit_id}`, department_id: null, permissions: ['approver_3'] });
const sessionOf = (uuid, over = {}) => ({
  me: { user: { uuid, unit_id: 1, unit_name: 'u1' }, permissions: ['approver_3'], unit_roles: [role(2), role(3)], ...over },
  catalog: { units: [1, 2, 3].map((id) => ({ id, name: `u${id}` })) },
});

function read(next) {
  session.current = next;
  let result;
  renderToStaticMarkup(createElement(function Probe() {
    result = useUnitSelection();
    return null;
  }));
  return result;
}

let store;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal('window', { localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) } });
});
afterEach(() => {
  exitTutorialMode();
  vi.unstubAllGlobals();
});

it('keeps the choice of one user from another, and out of a one-unit view', () => {
  saveUnits('a', [2, 3]);
  expect(read(sessionOf('a'))).toMatchObject({ selected: [2, 3], units: '2,3', several: true });
  expect(read(sessionOf('b')).selected).toBe(null);
  expect(read(sessionOf('a', { view_as: { role: 'approver', types: [3] } }))).toMatchObject({ selected: null, several: false });
  expect(read(sessionOf('a')).selected).toEqual([2, 3]);
});

it('is off inside a tutorial, cannot be changed there, and comes back after it', () => {
  saveUnits('a', [2]);
  enterTutorialMode(() => {});
  const inside = read(sessionOf('a'));
  expect(inside.selected).toBe(null);
  expect(inside.scoped({ queryKey: ['overview'], queryFn: () => {} }).queryKey).toEqual(['overview']);
  inside.select([3]);
  exitTutorialMode();
  expect(read(sessionOf('a')).selected).toEqual([2]);
});

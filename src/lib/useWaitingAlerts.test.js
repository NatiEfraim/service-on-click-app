import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// a tiny hook runner: refs live between renders, an effect runs again when its dependencies change
const run = vi.hoisted(() => ({ slots: [], at: 0, effects: [] }));
vi.mock('react', () => ({
  useRef: (initial) => (run.slots[run.at] ??= { current: initial }, run.slots[run.at++]),
  useSyncExternalStore: () => true,
  useEffect: (effect, deps) => {
    const slot = (run.slots[run.at++] ??= {});
    if (slot.deps && deps && deps.every((dep, i) => Object.is(dep, slot.deps[i]))) return;
    slot.deps = deps;
    run.effects.push(effect);
  },
}));
vi.mock('next/navigation', () => ({ useRouter: () => null }));
vi.mock('@/providers/SessionProvider', () => ({ useSession: () => ({ me, typeName: String }) }));
vi.mock('@/lib/api/endpoints', () => ({ bookingsApi: { list: vi.fn() } }));
vi.mock('./notificationDelivery', () => ({ deliverNotification: vi.fn(async (prepare) => { sent.push(await prepare()); }) }));
import { deliverNotification } from './notificationDelivery';
import { bookingsApi } from '@/lib/api/endpoints';
import { useWaitingAlerts } from './useWaitingAlerts';

const sent = [];
const me = { user: { uuid: 'u' }, permissions: [] };
const Render = (count, filtered = false) => {
  run.at = 0;
  useWaitingAlerts(count === null ? null : { awaiting_me: { count }, by_type: {} }, true, filtered);
  run.effects.splice(0).forEach((effect) => effect());
};
const alerts = () => deliverNotification.mock.calls.length;

beforeEach(() => {
  run.slots = [];
  vi.clearAllMocks();
  vi.stubGlobal('document', { hidden: true });
  vi.stubGlobal('Image', class { set src(_value) { this.onerror(); } });
});
afterEach(() => vi.unstubAllGlobals());

it('alerts when the waiting count grows, once', () => {
  Render(null);
  Render(2);
  Render(3);
  Render(3);
  expect(alerts()).toBe(1);
});

it('covers every unit while the site is narrowed, and choosing units is not news', async () => {
  sent.length = 0;
  Render(2);
  Render(2, true);
  Render(2);
  expect(alerts()).toBe(0);
  Render(2, true);
  Render(4, true);
  expect(alerts()).toBe(1);
  Render(5, true);
  await vi.waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[0].body).toContain('בכל היחידות');
  expect(bookingsApi.list.mock.calls[0][0]).not.toHaveProperty('units');
});

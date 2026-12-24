import { beforeEach, expect, it, vi } from 'vitest';

// a tiny hook runner: effects run on the first render, and their cleanups on leaving
const run = vi.hoisted(() => ({ cleanups: [], setters: [], pending: false, options: null, toast: null, drafts: {} }));
vi.mock('react', async (original) => ({
  ...(await original()),
  useRef: (initial) => ({ current: initial }),
  useState: (initial) => {
    const set = vi.fn();
    run.setters.push(set);
    return [run.setters.length === 1 ? run.drafts : initial, set];
  },
  useEffect: (effect) => { run.cleanups.push(effect()); },
}));
vi.mock('@/providers/UiProvider', () => ({ useToast: () => run.toast }));
vi.mock('./useSettings', () => ({ useReloadSettings: () => vi.fn() }));
vi.mock('@/lib/useSaveMutation', () => ({ useSaveMutation: (options) => { run.options = options; return { isPending: run.pending, mutate: vi.fn() }; } }));
import { OperationsTab as open } from './OperationsTab';

const settings = { can_edit_references: true, system_references: [{ id: 1, name: 'max', title: 'א', value: { max: 3 }, can_edit: true }] };
const dirty = vi.fn();
const show = () => open({ unitId: 2, bookingTypeId: 5, settings, onDirtyChange: dirty });
beforeEach(() => {
  Object.assign(run, { cleanups: [], setters: [], pending: false, toast: vi.fn(), drafts: { 1: { max: '4' } } });
  dirty.mockClear();
});

it('tells a failed save in the tab, and as a toast once the tab was left', () => {
  show();
  const setError = run.setters[2];
  run.options.onFailed({ message: 'נכשל' });
  expect([setError.mock.calls, run.toast.mock.calls]).toEqual([[['נכשל']], []]);
  run.cleanups.forEach((cleanup) => cleanup?.());
  run.options.onFailed({ message: 'נכשל' });
  expect(setError).toHaveBeenCalledTimes(1);
  expect(run.toast).toHaveBeenCalledWith(expect.stringContaining('נכשל'), 'bad');
});

it('does not call changes unsaved while they are being saved', () => {
  show();
  expect(dirty).toHaveBeenLastCalledWith(true);
  Object.assign(run, { pending: true, setters: [] });
  show();
  expect(dirty).toHaveBeenLastCalledWith(false);
});

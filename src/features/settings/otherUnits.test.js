import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({ get: [], send: [] }));
vi.mock('@/lib/api/client', async (original) => ({
  ...(await original()),
  getData: vi.fn(async (...args) => { calls.get.push(args); return []; }),
  send: vi.fn(async (...args) => { calls.send.push(args); return {}; }),
}));
vi.mock('@/providers/UiProvider', () => ({ useConfirm: () => vi.fn(), useToast: () => vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({}), useSearchParams: () => new URLSearchParams(), usePathname: () => '/' }));
import { settingsApi } from '@/lib/api/endpoints';
import { DatesTab } from './DatesTab';
import { OperationsTab } from './OperationsTab';
import { reloadSettings } from './useSettings';

const row = (id, can_edit, name = 'hours') => ({ id, name, title: `שורה ${id}`, value: { start_time: '08:00' }, can_edit });
const dates = (can_edit) => ({ id: 9, name: 'restriction_dates_x', value: { dates: ['2027-01-01'] }, can_edit });
const draw = (Tab, props) => renderToStaticMarkup(createElement(QueryClientProvider, { client: new QueryClient() }, createElement(Tab, { unitId: 2, bookingTypeId: 5, ...props })));

beforeEach(() => { calls.get.length = 0; calls.send.length = 0; });

it('names the edited unit in every call', async () => {
  await settingsApi.saveSystemReferences(2, 5, { 1: {} });
  await settingsApi.barberDays(2);
  await settingsApi.barberDayBookings(2, '2027-01-01');
  expect(calls.send[0][2]).toEqual({ unit_id: 2, booking_type_id: 5, details_values: { 1: {} } });
  expect(calls.get.map((args) => args[1])).toEqual([{ unit_id: 2 }, { date: '2027-01-01', unit_id: 2 }]);
});

describe('operation settings', () => {
  it('locks a row by its own flag, with one line for the section', () => {
    const html = draw(OperationsTab, { settings: { can_edit_references: true, system_references: [row(1, true), row(2, false), row(3, false)] } });
    expect(html.match(/st-locked-row/g)).toHaveLength(2);
    expect(html.match(/חלות על כל היחידות/g)).toHaveLength(1);
    expect(html).toContain('st-savebar');
  });

  it('has no save button when no row is open, and says when the unit has no rows', () => {
    expect(draw(OperationsTab, { settings: { can_edit_references: true, system_references: [row(1, false)] } })).not.toContain('st-savebar');
    const empty = draw(OperationsTab, { settings: { can_edit_references: false, system_references: [] } });
    expect(empty).toContain('עדיין אין הגדרות תפעול');
    expect(empty).not.toContain('st-savebar');
  });
});

it('shows the blocked dates for reading to a role held only in that unit', () => {
  const settings = (can_edit) => ({ can_edit_references: true, can_edit_restriction_dates: can_edit, system_references: [dates(can_edit)] });
  const closed = draw(DatesTab, { homeUnit: false, settings: settings(false) });
  expect(closed).toContain('חלים על כל היחידות');
  // the same in the own unit, when the role there was given separately
  expect(draw(DatesTab, { homeUnit: true, settings: settings(false) })).toContain('חלים על כל היחידות');
  expect(draw(DatesTab, { homeUnit: true, settings: { ...settings(false), can_edit_references: false } })).not.toContain('חלים על כל היחידות');
  expect(closed).not.toContain('שמירת שינויים');
  expect(draw(DatesTab, { homeUnit: true, settings: settings(true) })).toContain('שמירת שינויים');
  // an API without the flags
  const old = { system_references: [dates(undefined)] };
  expect(draw(DatesTab, { homeUnit: false, settings: old })).not.toContain('שמירת שינויים');
  expect(draw(DatesTab, { homeUnit: true, settings: old })).toContain('שמירת שינויים');
});

it('refreshes the saved unit alone, and every unit for what they share', async () => {
  const client = new QueryClient();
  const list = [['settings', 1, 5], ['settings', 2, 5], ['settings', 1, 6]];
  const fresh = () => list.forEach((key) => client.setQueryData(key, {}));
  const stale = () => list.map((key) => client.getQueryState(key).isInvalidated);
  fresh();
  await reloadSettings(client, 2, 5);
  expect(stale()).toEqual([false, true, false]);
  fresh();
  await reloadSettings(client, 2, 5, { everyUnit: true });
  expect(stale()).toEqual([true, true, false]);
});

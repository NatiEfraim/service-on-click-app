import { expect, it, vi } from 'vitest';

const seen = vi.hoisted(() => ({ queries: [], selected: [1] }));
const everyone = [{ uuid: 'avi', full_name: 'אבי מזרחי' }, { uuid: 'dana', full_name: 'דנה לוי' }];
// the scoped lists know dana alone; the plain one, everybody
vi.mock('@tanstack/react-query', () => ({
  useQuery: (options) => {
    seen.queries.push(options);
    if (options.scope) return { data: options.queryKey.includes('nco-roles') ? [] : [everyone[1]] };
    return { data: options.enabled ? everyone : undefined };
  },
}));
vi.mock('@/lib/useUnitSelection', () => ({ useUnitSelection: () => ({ selected: seen.selected, scoped: (options) => ({ ...options, scope: true }) }) }));
vi.mock('@/lib/api/endpoints', () => ({ bookingsApi: {}, peopleApi: {} }));
import { useTopicNcos as readNcos } from './useTopicNcos';

it('keeps the name of a picked handler who is not in the chosen units', () => {
  expect(readNcos(true, '', 'avi')).toEqual([everyone[0]]);
});

it('asks for the full list only when a name is missing', () => {
  seen.queries = [];
  readNcos(true, '', 'dana');
  expect(seen.queries.at(-1).enabled).toBe(false);
});

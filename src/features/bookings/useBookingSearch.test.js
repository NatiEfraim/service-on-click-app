import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-query', () => ({ useQuery: vi.fn((options) => options) }));
vi.mock('@/lib/api/endpoints', () => ({ bookingsApi: { list: vi.fn() } }));
import { bookingsApi } from '@/lib/api/endpoints';
import { useBookingSearch } from './useBookingSearch';

beforeEach(() => vi.clearAllMocks());

it('separates search results by requested page size', () => {
  const small = useBookingSearch('123', { perPage: 6 });
  const large = useBookingSearch('123', { perPage: 25 });
  expect(small.queryKey).not.toEqual(large.queryKey);
  const signal = new AbortController().signal;
  large.queryFn({ signal });
  expect(bookingsApi.list).toHaveBeenCalledWith({ q: '123', per_page: 25 }, signal);
});

it('keeps short and explicitly disabled searches inactive', () => {
  expect(useBookingSearch('1').enabled).toBe(false);
  expect(useBookingSearch('123', { enabled: false }).enabled).toBe(false);
});

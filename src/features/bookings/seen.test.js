import { describe, expect, it } from 'vitest';

import { rowLook, withSeen } from './seen';

describe('rowLook (a row of the calls list)', () => {
  it('is new until the person opened it, then opened', () => {
    expect(rowLook({ is_seen: false, stage: 'approver' })).toBe('new');
    expect(rowLook({ is_seen: true, stage: 'approver' })).toBe('opened');
  });

  it('never calls a closed request new, and says nothing when the server does not', () => {
    expect(rowLook({ is_seen: false, stage: 'closed' })).toBe('');
    expect(rowLook({ stage: 'approver' })).toBe('');
  });
});

describe('withSeen (the saved lists after a request was opened)', () => {
  const rows = [{ uuid: 'a', is_seen: false }, { uuid: 'b', is_seen: false }];

  it('marks the request in a list that loads on, and leaves the other pages as they were', () => {
    const data = { pages: [{ data: rows, meta: { page: 1 } }, { data: [{ uuid: 'c', is_seen: false }], meta: { page: 2 } }], pageParams: [1, 2] };
    const next = withSeen(data, 'b');
    expect(next.pages[0].data).toEqual([{ uuid: 'a', is_seen: false }, { uuid: 'b', is_seen: true }]);
    expect(next.pages[1]).toBe(data.pages[1]);
    expect(next.pageParams).toEqual([1, 2]);
    expect(rows[1].is_seen).toBe(false);
  });

  it('marks it in one page and among the oldest of a domain page', () => {
    expect(withSeen({ data: rows }, 'a').data[0].is_seen).toBe(true);
    expect(withSeen({ oldest: rows, totals: { open: 2 } }, 'a')).toEqual({ oldest: [{ uuid: 'a', is_seen: true }, rows[1]], totals: { open: 2 } });
  });

  it('gives back the same data when there is nothing to change, so nothing is drawn again', () => {
    for (const data of [{ pages: [{ data: rows }] }, { data: rows }, { oldest: rows }, { uuid: 'a', is_seen: false }, undefined]) expect(withSeen(data, 'z')).toBe(data);
    const seen = { data: [{ uuid: 'a', is_seen: true }] };
    expect(withSeen(seen, 'a')).toBe(seen);
  });
});

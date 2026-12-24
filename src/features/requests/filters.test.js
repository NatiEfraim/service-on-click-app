import { describe, expect, it } from 'vitest';
import { advancedCount, legacyQueueTarget, DEFAULT_FILTERS, withinUnits, parseFilters, toApiParams, toSearchParams } from './filters';

const parse = (query) => parseFilters(new URLSearchParams(query));

describe('parseFilters', () => {
  it('starts from the open view with the default sort', () => {
    expect(parse('')).toEqual(DEFAULT_FILTERS);
  });

  it('reads a dashboard link', () => {
    const filters = parse('view=overdue&types=3&stage=approver&page=2');
    expect(filters).toMatchObject({ view: 'overdue', types: '3', stage: 'approver', page: 2 });
  });

  it('reads the department a service-areas card links with, and sends it to the list as given', () => {
    const filters = parse('view=open&types=8&units=1&departments=2');
    expect(filters).toMatchObject({ types: '8', units: '1', departments: '2' });
    expect(toApiParams(filters)).toMatchObject({ types: '8', units: '1', departments: '2', open_only: true });
    expect(advancedCount(filters)).toBe(3);
    expect(parse(toSearchParams(filters).toString())).toEqual(filters);
  });

  it('ignores anything unknown or malformed instead of breaking the screen', () => {
    const filters = parse('view=nonsense&sort=drop_table&dir=sideways&page=-4');
    expect(filters.view).toBe('open');
    expect(filters.sort).toBe(DEFAULT_FILTERS.sort);
    expect(filters.dir).toBe(DEFAULT_FILTERS.dir);
    expect(filters.page).toBe(1);
  });
});

describe('toSearchParams', () => {
  it('leaves out every default so links stay short', () => {
    expect(toSearchParams(DEFAULT_FILTERS).toString()).toBe('');
  });

  it('round-trips a filtered list', () => {
    const filters = parse('view=all&q=%D7%90%D7%A4%D7%A8%D7%99%D7%9D&types=1%2C2&sort=serial_number&dir=asc&page=3');
    expect(parse(toSearchParams(filters).toString())).toEqual(filters);
  });

  it('does not touch the parameters it does not own (the open booking drawer)', () => {
    const params = toSearchParams({ ...DEFAULT_FILTERS, view: 'mine' }, new URLSearchParams('booking=287575&view=all&q=old'));
    expect(params.get('booking')).toBe('287575');
    expect(params.get('view')).toBe('mine');
    expect(params.has('q')).toBe(false);
  });
});

describe('toApiParams', () => {
  it('maps each quick view to the API filters', () => {
    expect(toApiParams({ ...DEFAULT_FILTERS, view: 'open' })).toMatchObject({ open_only: true, mine: false, overdue: false, sync: '' });
    expect(toApiParams({ ...DEFAULT_FILTERS, view: 'mine' })).toMatchObject({ open_only: true, mine: true });
    expect(toApiParams({ ...DEFAULT_FILTERS, view: 'overdue' })).toMatchObject({ open_only: true, overdue: true });
    expect(toApiParams({ ...DEFAULT_FILTERS, view: 'decide' })).toMatchObject({ open_only: false, sync: 'conflict' });
    expect(toApiParams({ ...DEFAULT_FILTERS, view: 'all' })).toMatchObject({ open_only: false, mine: false, overdue: false, sync: '' });
  });

  it('passes the filters and the paging through', () => {
    expect(toApiParams({ ...DEFAULT_FILTERS, types: '3', stage: 'approver', page: 2, ids: '1,2' }, 50)).toMatchObject({ types: '3', stage: 'approver', page: 2, ids: '1,2', per_page: 50 });
  });

  it('asks for the ביטחון מידע officer\'s stage in words the API knows: never two stages at once, which it answers with nothing', () => {
    expect(toApiParams({ ...DEFAULT_FILTERS, types: '15', stage: 'topic_handler' })).toMatchObject({ types: '15', stage: '', statuses: '1,2,15,16', open_only: true });
    expect(toApiParams({ ...DEFAULT_FILTERS, stage: 'topic_handler' })).toMatchObject({ types: '15,16', stage: '' });
  });
});

describe('several stages at once', () => {
  it('go to the API as a list, the officer\'s stage in the API\'s own words', () => {
    expect(toApiParams({ ...DEFAULT_FILTERS, stage: 'approver,closed' })).toMatchObject({ stage: 'approver,closed', types: '' });
    expect(toApiParams({ ...DEFAULT_FILTERS, stage: 'closed,topic_handler' })).toMatchObject({ stage: 'closed,vice_approver:15,approver:15,vice_approver:16,approver:16', types: '', statuses: '' });
  });
});

describe('advancedCount', () => {
  it('counts only the filters behind the "advanced" button', () => {
    expect(advancedCount({ ...DEFAULT_FILTERS, q: 'x', ids: '1' })).toBe(0);
    expect(advancedCount({ ...DEFAULT_FILTERS, types: '3', from: '2026-10-01' })).toBe(2);
  });
});

describe('unified work queue filters', () => {
  it('redirects a legacy queue link with all filters and the open booking preserved', () => {
    const target = new URL(legacyQueueTarget({ types: '5', stage: 'barber', from: '2026-11-01', booking: '123', q: 'בדיקה' }), 'http://localhost');
    expect(target.pathname).toBe('/requests');
    expect(Object.fromEntries(target.searchParams)).toMatchObject({ view: 'mine', types: '5', stage: 'barber', from: '2026-11-01', booking: '123', q: 'בדיקה', sort: 'stage_age_hours', dir: 'desc' });
  });
  it('keeps explicit sorting on old links', () => {
    expect(legacyQueueTarget({ sort: 'serial_number', dir: 'asc' })).toContain('sort=serial_number&dir=asc');
  });
  it('preserves search, advanced filters and sorting when changing views', () => {
    const current = parse('view=mine&q=123&types=5&stage=barber&statuses=1&from=2026-11-01&sort=serial_number&dir=asc');
    const next = parse(toSearchParams({ ...current, view: 'all' }).toString());
    expect(next).toEqual({ ...current, view: 'all' });
    expect(toApiParams(next)).toMatchObject({ mine: false, open_only: false });
  });
});

describe('withinUnits', () => {
  const catalog = { units: [{ id: 1 }, { id: 3 }], departments: [{ id: 10, unit_id: 1 }, { id: 30, unit_id: 3 }] };
  const within = (units, departments, selected) => {
    const filters = withinUnits({ ...DEFAULT_FILTERS, units, departments }, selected, catalog);
    return [filters.units, filters.departments];
  };

  it('leaves a link alone while all units are shown', () => expect(within('5', '50', null)).toEqual(['5', '50']));
  it('drops the units and departments that are not chosen, so an old link never empties the list', () => {
    expect(within('5', '', [1, 3])).toEqual(['', '']);
    expect(within('1,5', '10,30', [1, 3])).toEqual(['1', '10']);
    expect(within('1', '10,30', [1])).toEqual(['', '10']);
  });
});

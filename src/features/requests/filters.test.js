import { describe, expect, it } from 'vitest';
import { advancedCount, legacyQueueTarget, DEFAULT_FILTERS, parseFilters, toApiParams, toSearchParams } from './filters';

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

describe('links and saved views of before the one decision station', () => {
  const read = (query) => { const { stage, statuses } = parseFilters(new URLSearchParams(query)); return { stage, statuses }; };
  it('finds the מש"ק תחום stage at the decision', () => {
    expect(read('stage=vice_approver')).toEqual({ stage: 'approver', statuses: '' });
  });
  it('finds a wait by its status: it is no stage any more', () => {
    expect(['supplier_files', 'supplier_approval', 'supplier_number', 'external_party'].map((stage) => read(`stage=${stage}`))).toEqual(['8', '9', '10', '19'].map((statuses) => ({ stage: '', statuses })));
  });
  it('leaves the stages of today as they are', () => {
    expect(read('stage=control_officer&statuses=9')).toEqual({ stage: 'control_officer', statuses: '9' });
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

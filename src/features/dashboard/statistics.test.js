import { describe, expect, it } from 'vitest';

import { ALL_DOMAINS, figuresOf, rankedDomains, stageHref, stagesOfAll, statusHref } from './statistics';

const type = (id, by_stage, by_status, extra = {}) => {
  const total = Object.values(by_status).reduce((sum, n) => sum + n, 0);
  const open = Object.values(by_stage).reduce((sum, n) => sum + n, 0);
  return { booking_type_id: id, name: `תחום ${id}`, total, open, closed: total - open, overdue: null, by_stage, by_status, ...extra };
};

const statistics = {
  totals: { total: 22, open: 14, closed: 8, overdue: 2 },
  booking_types: [
    type(1, { vice_approver: 3, approver: 2 }, { 1: 3, 15: 2, 5: 4 }, { overdue: 2 }),
    type(5, { barber: 1, closed: 1 }, { 1: 1, 11: 1, 6: 2 }),
    type(8, { control_officer: 1, approver: 1 }, { 1: 1, 15: 1, 4: 2 }),
    type(13, {}, {}),
    type(15, { vice_approver: 2, approver: 3 }, { 1: 2, 15: 3 }),
  ],
};

describe('figuresOf', () => {
  it('gives one domain its own figures', () => {
    expect(figuresOf(statistics, 1)).toMatchObject({ total: 9, open: 5, closed: 4, overdue: 2, by_status: { 1: 3, 15: 2, 5: 4 } });
  });

  it('gives all the domains the totals, and their statuses added up', () => {
    expect(figuresOf(statistics, ALL_DOMAINS)).toEqual({ total: 22, open: 14, closed: 8, overdue: 2, by_status: { 1: 7, 15: 6, 5: 4, 11: 1, 6: 2, 4: 2 } });
  });

  it('copes with figures that have not arrived, and with a domain they do not name', () => {
    expect(figuresOf(undefined, ALL_DOMAINS)).toBeNull();
    expect(figuresOf(statistics, 99)).toBeNull();
  });
});

describe('rankedDomains', () => {
  it('puts the domains with the most open requests first, and keeps every domain, an empty one too', () => {
    expect(rankedDomains(statistics).map((domain) => domain.booking_type_id)).toEqual([1, 15, 5, 8, 13]);
    expect(rankedDomains(undefined)).toEqual([]);
  });

  it('leaves the answer of the server as it was', () => {
    const before = statistics.booking_types.map((domain) => domain.booking_type_id);
    rankedDomains(statistics);
    expect(statistics.booking_types.map((domain) => domain.booking_type_id)).toEqual(before);
  });
});

describe('stagesOfAll', () => {
  const stages = stagesOfAll(statistics);
  const by = (id) => stages.find((stage) => stage.id === id);

  it('adds the domains up by stage, and remembers which domains each stage is of', () => {
    expect(by('vice_approver')).toMatchObject({ count: 3, types: [1], label: 'מש"ק תחום' });
    expect(by('approver')).toMatchObject({ count: 3, types: [1, 8], label: 'מפקד תחום' });
    expect(by('control_officer')).toMatchObject({ count: 1, types: [8] });
  });

  it('keeps the ביטחון מידע officer apart from the approval stages of the camp, as the chart of one domain does', () => {
    expect(by('topic_handler')).toMatchObject({ count: 5, types: [15], label: 'קצין ביטחון מידע' });
  });

  it('counts every open request once: the columns add up to the total', () => {
    expect(stages.reduce((sum, stage) => sum + stage.count, 0)).toBe(statistics.totals.open);
    expect(by('closed')).toMatchObject({ count: 1, types: [5], label: 'תור שאושר' });
  });

  it('shows no empty stage, and nothing at all without open requests', () => {
    expect(stages.every((stage) => stage.count > 0 && stage.color)).toBe(true);
    expect(stagesOfAll({ booking_types: [type(13, {}, {})] })).toEqual([]);
    expect(stagesOfAll(undefined)).toEqual([]);
  });
});

describe('the links to the list', () => {
  it('opens exactly what a column counted', () => {
    expect(stageHref({ id: 'approver', types: [1, 8] })).toBe('/requests?view=open&types=1,8&stage=approver');
    expect(stageHref({ id: 'closed', types: [5] })).toBe('/requests?view=open&types=5&statuses=11');
  });

  it('opens a status of one domain, or of all of them', () => {
    expect(statusHref(5, 1)).toBe('/requests?view=all&types=1&statuses=5');
    expect(statusHref(5, ALL_DOMAINS)).toBe('/requests?view=all&statuses=5');
  });
});

import { describe, expect, it } from 'vitest';

import { ALL_DOMAINS, figuresOf, stageHref, stageItems, statusHref, statusItems } from './statistics';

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

describe('stageItems', () => {
  const stages = stageItems(statistics.booking_types);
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
    expect(stageItems([type(13, {}, {})])).toEqual([]);
    expect(stageItems(undefined)).toEqual([]);
  });

  it('gives one domain the same: an approved appointment is one of its open requests', () => {
    const barber = stageItems([{ booking_type_id: 5, by_stage: { barber: 1, closed: 1 } }]);
    expect(barber.map(({ label, count, types }) => [label, count, types])).toEqual([['ממתין לספר', 1, [5]], ['תור שאושר', 1, [5]]]);
    expect(stageHref(barber[1])).toBe('/requests?view=open&types=5&statuses=11');
  });
});

describe('statusItems', () => {
  const catalog = { statuses: [{ id: 1, display_name: 'ההזמנה נשלחה' }, { id: 5, display_name: 'סיום טיפול' }, { id: 15, display_name: 'הועברה לאישור סופי' }] };

  it('names every status by its display_name, the most requests first', () => {
    expect(statusItems({ 1: 7, 5: 9, 15: 0 }, catalog)).toEqual([
      { id: 5, label: 'סיום טיפול', count: 9, color: 'var(--ok)' },
      { id: 1, label: 'ההזמנה נשלחה', count: 7, color: 'var(--warn)' },
    ]);
  });

  it('adds up to every request of the figures, open and closed', () => {
    const figures = figuresOf(statistics, ALL_DOMAINS);
    expect(statusItems(figures.by_status, catalog).reduce((sum, status) => sum + status.count, 0)).toBe(figures.total);
  });

  it('copes with a status the catalog does not name, and with figures that have not arrived', () => {
    expect(statusItems({ 77: 2 }, catalog)).toMatchObject([{ id: 77, label: 'סטטוס 77' }]);
    expect(statusItems(undefined, undefined)).toEqual([]);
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

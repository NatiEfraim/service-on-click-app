import { describe, expect, it } from 'vitest';

import { reportChoices } from './report-choices';

const catalog = {
  booking_types: [{ id: 1, display_name: 'רכב שיתופי' }, { id: 8, display_name: 'הובלות' }, { id: 14, display_name: 'מתן סיווג ביטחוני' }],
  booking_type_statuses: { 1: [1, 3, 5], 8: [1, 3, 5, 9, 17], 14: [101, 105] },
  statuses: [1, 3, 5, 9, 17, 101, 105].map((id) => ({ id })),
};
const ids = (list) => list.map((item) => item.id);

describe('reportChoices (the reports page)', () => {
  it('offers the domains the server says the person may report on, and the statuses they can have', () => {
    const approver = reportChoices({ report_booking_types: [1] }, catalog);
    expect([ids(approver.types), ids(approver.statuses)]).toEqual([[1], [1, 3, 5]]);
    const superAdmin = reportChoices({ report_booking_types: [1, 8, 14] }, catalog);
    expect([ids(superAdmin.types), ids(superAdmin.statuses)]).toEqual([[1, 8, 14], [1, 3, 5, 9, 17, 101, 105]]);
  });

  it('narrows the statuses to the picked domain, and keeps every domain in the list', () => {
    const picked = reportChoices({ report_booking_types: [1, 8] }, catalog, '8');
    expect([ids(picked.types), ids(picked.statuses)]).toEqual([[1, 8], [1, 3, 5, 9, 17]]);
  });

  it('offers nothing to a person who may report on nothing', () => {
    expect(reportChoices({}, catalog)).toEqual({ types: [], statuses: [] });
  });
});

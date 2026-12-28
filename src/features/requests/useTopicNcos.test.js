import { describe, expect, it } from 'vitest';
import { handlerRoleOf, topicNcos, typeIds, withChosen } from './useTopicNcos';

const handlers = [
  { uuid: 'avi', full_name: 'אבי מזרחי' },
  { uuid: 'dana', full_name: 'דנה לוי' },
  { uuid: 'noa', full_name: 'נועה כהן' },
];

describe('topicNcos', () => {
  it('keeps only handlers who are מש"ק תחום in some domain', () => {
    const holders = [
      { uuid: 'avi', permissions: [{ booking_type_id: 1, role: 'approver' }, { booking_type_id: 2, role: 'approver' }] },
      { uuid: 'dana', permissions: [{ booking_type_id: 1, role: 'approver' }, { booking_type_id: 3, role: 'vice_approver' }] },
      { uuid: 'noa', permissions: [{ booking_type_id: 2, role: 'vice_approver' }] },
    ];
    expect(topicNcos(handlers, holders).map((person) => person.uuid)).toEqual(['dana', 'noa']);
  });

  it('is empty when nothing is loaded or nobody is a מש"ק', () => {
    expect(topicNcos(undefined, undefined)).toEqual([]);
    expect(topicNcos(handlers, [{ uuid: 'avi', permissions: [] }])).toEqual([]);
  });
});

describe('topicNcos with a chosen domain', () => {
  const holders = [
    { uuid: 'dana', permissions: [{ booking_type_id: 1, role: 'approver' }, { booking_type_id: 3, role: 'vice_approver' }] },
    { uuid: 'noa', permissions: [{ booking_type_id: 2, role: 'vice_approver' }] },
  ];
  it('keeps only the מש"קים of the chosen domains', () => {
    expect(topicNcos(handlers, holders, [3]).map((person) => person.uuid)).toEqual(['dana']);
    expect(topicNcos(handlers, holders, [1]).map((person) => person.uuid)).toEqual([]);
    expect(topicNcos(handlers, holders, [2, 3]).map((person) => person.uuid)).toEqual(['dana', 'noa']);
  });
  it('reads the domain filter value', () => {
    expect(typeIds('')).toEqual([]);
    expect(typeIds('11')).toEqual([11]);
    expect(typeIds('11,12')).toEqual([11, 12]);
  });
});

describe('topicNcos and the barber bookings', () => {
  const holders = [
    { uuid: 'avi', permissions: [{ booking_type_id: 5, role: 'barber' }] },
    { uuid: 'dana', permissions: [{ booking_type_id: 5, role: 'vice_approver' }] },
    { uuid: 'noa', permissions: [{ booking_type_id: 5, role: 'vice_approver' }, { booking_type_id: 2, role: 'vice_approver' }] },
  ];
  const shown = (types) => topicNcos(handlers, holders, types).map((person) => person.uuid);

  it('lists all who may answer or cancel an appointment when these are the only bookings chosen', () => {
    expect([handlerRoleOf([5]), shown([5])]).toEqual(['barber', ['avi', 'dana', 'noa']]);
  });

  it('lists no approver of another domain', () => {
    const approvers = [
      { uuid: 'dana', permissions: [{ booking_type_id: 5, role: 'approver' }] },
      { uuid: 'noa', permissions: [{ booking_type_id: 2, role: 'approver' }] },
    ];
    expect(topicNcos(handlers, [holders[0], ...approvers], [5]).map((person) => person.uuid)).toEqual(['avi', 'dana']);
    expect(topicNcos(handlers, approvers, [2, 5])).toEqual([]);
  });

  it('lists the מש"קים otherwise, without one who only manages the barber\'s schedule', () => {
    expect([[], [2, 5], [2]].map(handlerRoleOf)).toEqual(['vice_approver', 'vice_approver', 'vice_approver']);
    expect([shown([]), shown([2, 5])]).toEqual([['noa'], ['noa']]);
  });
});

describe('withChosen', () => {
  it('keeps a chosen person who no longer fits, so the active filter shows', () => {
    expect(withChosen([], handlers, 'avi')).toEqual([{ uuid: 'avi', full_name: 'אבי מזרחי' }]);
    expect(withChosen([], handlers, 'gone')).toEqual([{ uuid: 'gone', full_name: 'משתמש שנבחר' }]);
    expect(withChosen([handlers[1]], handlers, 'dana')).toEqual([handlers[1]]);
    expect(withChosen([handlers[1]], handlers, '')).toEqual([handlers[1]]);
  });
});

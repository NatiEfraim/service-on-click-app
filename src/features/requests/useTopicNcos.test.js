import { describe, expect, it } from 'vitest';
import { topicNcos, typeIds, withChosen } from './useTopicNcos';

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

describe('withChosen', () => {
  it('keeps a chosen person who no longer fits, so the active filter shows', () => {
    expect(withChosen([], handlers, 'avi')).toEqual([{ uuid: 'avi', full_name: 'אבי מזרחי' }]);
    expect(withChosen([], handlers, 'gone')).toEqual([{ uuid: 'gone', full_name: 'משתמש שנבחר' }]);
    expect(withChosen([handlers[1]], handlers, 'dana')).toEqual([handlers[1]]);
    expect(withChosen([handlers[1]], handlers, '')).toEqual([handlers[1]]);
  });
});

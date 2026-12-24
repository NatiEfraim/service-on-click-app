import { describe, expect, it } from 'vitest';
import { bySystem, chainTable } from './chain';

const dana = { uuid: 'a', full_name: 'דנה' };
const level = (role, ...people) => ({ role, people });

describe('bySystem', () => {
  it('parts the domains by system and leaves out a system with none', () => {
    const rows = [1, 20, 8].map((id) => ({ booking_type_id: id }));
    expect(bySystem(rows).map(({ id, rows: own }) => [id, own.map((row) => row.booking_type_id)])).toEqual([['camp', [1, 8]], ['ict', [20]]]);
  });
});

describe('chainTable', () => {
  const rows = [
    { booking_type_id: 1, above: [], below: [level('approver', dana), level('vice_approver')] },
    { booking_type_id: 8, above: [level('admin', dana)], below: [level('approver'), level('vice_approver'), level('transportation_control_officer', dana)] },
    { booking_type_id: 10, above: [], below: [level('approver'), level('vice_approver'), level('out_unit_food_control_officer')] },
  ];

  it('gives each role name one column, in the order of the chain', () => {
    expect(chainTable(rows, 'below').columns).toEqual(['מפקד תחום', 'מש"ק תחום', 'רמ"ד תו"ב']);
  });

  it('tells a role nobody holds from a role the domain does not have', () => {
    const [car] = chainTable(rows, 'below').lines;
    expect(car.people['מש"ק תחום']).toEqual([]);
    expect(car.people['רמ"ד תו"ב']).toBeUndefined();
  });

  it('leaves out the domains with nobody on that side', () => {
    expect(chainTable(rows, 'above').lines.map((line) => line.typeId)).toEqual([8]);
  });
});

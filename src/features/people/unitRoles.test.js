import { describe, expect, it } from 'vitest';
import { cellKey, grantChip } from './permissions';
import { mergeRoleHolders, personFromUser } from './people';
import {
  buildUnitEntries,
  changedCells,
  departmentRequiredRolesOf,
  otherUnitGrants,
  pickRole,
  unitChoices,
  unitMatrix,
  unitProblem,
  unitSteps,
  unitSummary,
} from './unitRoles';
import { canAct, otherUnitsOf } from '@/lib/nav';
import { mobileReachGap } from '@/lib/mobileSync';

const options = {
  units: [
    { id: 1, name: 'חט"ל', code: 'H', in_system: true, departments: [{ id: 7, name: 'נס"א' }] },
    { id: 2, name: 'מקטנא"ר', code: 'M', in_system: true, departments: [{ id: 9, name: 'אחזקה' }] },
    { id: 50, name: 'יחידה מהוותיקן', code: null, in_system: false, departments: [] },
  ],
  booking_types: [
    { id: 1, roles: ['admin', 'approver', 'vice_approver'] },
    { id: 8, roles: ['admin', 'approver', 'vice_approver', 'transportation_control_officer'] },
    { id: 99, roles: [] },
  ],
  department_required_roles: ['transportation_control_officer', 'out_unit_food_control_officer'],
};

const entry = { unit_id: 2, unit_name: 'מקטנא"ר', in_system: true, is_own_unit: false, department_id: null, department_name: null, roles: [{ booking_type_id: 1, role: 'approver' }] };
const typeName = (id) => ({ 1: 'רכב', 8: 'הסעות' })[id] ?? `סוג ${id}`;
const departmentRequired = departmentRequiredRolesOf(options);

describe('unitMatrix', () => {
  it('has a card for every booking type that can be given a role, with the role held on it', () => {
    const matrix = unitMatrix(options, entry);
    expect(matrix.rows.map((row) => row.bookingTypeId)).toEqual([1, 8]);
    expect(matrix.rows[0].cells.approver).toEqual({ value: true, lock: null });
    expect(matrix.rows[0].cells.admin).toEqual({ value: false, lock: null });
    expect(matrix.roles[0]).toBe('admin');
  });

  it('keeps a held role the options no longer offer, so it can be taken away', () => {
    const matrix = unitMatrix(options, { ...entry, roles: [{ booking_type_id: 5, role: 'approver' }] });
    expect(matrix.rows.find((row) => row.bookingTypeId === 5).cells.approver.value).toBe(true);
  });
});

describe('buildUnitEntries', () => {
  it('a unit from the server, untouched, has nothing to save', () => {
    const [unit] = buildUnitEntries({ data: { units: [entry] }, options, drafts: {} });
    expect(unit.changes).toEqual([]);
    expect(unit.chosen).toEqual([{ bookingTypeId: 1, role: 'approver' }]);
    expect(unit.departments).toEqual([{ id: 9, name: 'אחזקה' }]);
    expect(unitSummary(unit)).toBe('כל היחידה · 1 תחומים משובצים');
  });

  it('counts a role switched, a department picked, an added unit and a removed one', () => {
    const matrix = unitMatrix(options, entry);
    const edits = pickRole({}, matrix.rows[0], 'admin');
    const drafts = { 2: { edits, departmentId: 9 }, 50: { added: true, edits: pickRole({}, matrix.rows[1], 'vice_approver'), departmentId: null } };
    const [changed, added] = buildUnitEntries({ data: { units: [entry] }, options, drafts });

    expect(changed.chosen).toEqual([{ bookingTypeId: 1, role: 'admin' }]);
    expect(changed.changes.map((change) => change.kind)).toEqual(['cell', 'cell', 'department']);
    expect(changedCells(changed)).toEqual(new Set([cellKey('admin', 1), cellKey('approver', 1)]));
    expect(changed.departmentName).toBe('אחזקה');

    expect(added.isNew).toBe(true);
    expect(added.inSystem).toBe(false);
    expect(added.changes[0].kind).toBe('add');

    const [removed] = buildUnitEntries({ data: { units: [entry] }, options, drafts: { 2: { removed: true } } });
    expect(removed.changes).toEqual([{ kind: 'remove' }]);
    expect(unitSummary(removed)).toBe('תוסר בשמירה');
  });
});

describe('unitProblem and unitSteps', () => {
  it('refuses an added unit without a role and a רמ"ד תו"ב without a department', () => {
    const [empty] = buildUnitEntries({ data: { units: [] }, options, drafts: { 2: { added: true, edits: {}, departmentId: null } } });
    expect(unitProblem(empty, departmentRequired)).toMatch(/לא נבחר תפקיד/);

    const matrix = unitMatrix(options, null);
    const officer = pickRole({}, matrix.rows[1], 'transportation_control_officer');
    const [noDepartment] = buildUnitEntries({ data: { units: [] }, options, drafts: { 2: { added: true, edits: officer, departmentId: null } } });
    expect(unitProblem(noDepartment, departmentRequired)).toMatch(/חייב מחלקה/);

    const [withDepartment] = buildUnitEntries({ data: { units: [] }, options, drafts: { 2: { added: true, edits: officer, departmentId: 9 } } });
    expect(unitProblem(withDepartment, departmentRequired)).toBeNull();
  });

  it('adds, saves and removes - a unit with every role taken off is removed', () => {
    const matrix = unitMatrix(options, entry);
    const units = buildUnitEntries({
      data: { units: [entry, { ...entry, unit_id: 1, unit_name: 'חט"ל' }] },
      options,
      drafts: {
        2: { edits: pickRole({}, matrix.rows[1], 'vice_approver') },
        1: { edits: pickRole({}, matrix.rows[0], null) },
        50: { added: true, edits: pickRole({}, matrix.rows[0], 'approver'), departmentId: null },
      },
    });

    expect(unitSteps(units, ' מינוי ')).toEqual([
      { action: 'save', unitId: 2, body: { department_id: null, roles: [{ booking_type_id: 1, role: 'approver' }, { booking_type_id: 8, role: 'vice_approver' }], reason: 'מינוי' } },
      { action: 'remove', unitId: 1, reason: 'מינוי' },
      { action: 'add', unitId: 50, body: { unit_id: 50, department_id: null, roles: [{ booking_type_id: 1, role: 'approver' }], reason: 'מינוי' } },
    ]);
  });
});

describe('unitChoices', () => {
  it('leaves out the own unit and the listed ones, and marks a unit of Vatican\'s list', () => {
    expect(unitChoices(options, 1, [2])).toEqual([{ value: '50', label: 'יחידה מהוותיקן (לא במערכת)' }]);
  });
});

describe('the people lists', () => {
  const unitRoles = [{ unit_id: 2, unit_name: 'מקטנא"ר', department_id: 9, department_name: 'אחזקה', roles: [{ booking_type_id: 1, role: 'approver' }, { booking_type_id: 8, role: 'approver' }] }];

  it('turns each other unit into one chip', () => {
    const [grant] = otherUnitGrants(unitRoles);
    expect(grant).toMatchObject({ role: 'unit:2', unitId: 2, bookingTypeIds: [1, 8] });
    expect(grantChip(grant, typeName).label).toBe('מקטנא"ר · אחזקה: מפקד תחום · 2 תחומים');
    expect(grantChip(grant, typeName).title).toBe('מקטנא"ר · אחזקה - מפקד תחום: רכב, הסעות');
    expect(grantChip({ ...grant, bookingTypeIds: [1] }, typeName).label).toBe('מקטנא"ר · אחזקה: מפקד תחום רכב');
  });

  it('adds the chips to the rows of /users and of the role holders, and an older API without the key changes nothing', () => {
    const user = { uuid: 'u1', name: 'א', roles: [], permissions: [{ name: 'approver_1' }], unit_roles: unitRoles };
    expect(personFromUser(user).grants.map((grant) => grant.role)).toEqual(['approver', 'unit:2']);
    expect(personFromUser({ ...user, unit_roles: undefined }).grants.map((grant) => grant.role)).toEqual(['approver']);

    const [holder] = mergeRoleHolders([{ uuid: 'u1', full_name: 'א', permissions: [], unit_roles: unitRoles }], []);
    expect(holder.grants.map((grant) => grant.role)).toEqual(['unit:2']);
  });

  it('does not warn that a role of another unit misses the application', () => {
    const person = { phone: null, affiliation: { unitName: 'חט"ל' }, grants: otherUnitGrants(unitRoles) };
    expect(mobileReachGap(person)).toBeNull();
  });
});

describe('navigation', () => {
  it('a person whose roles are all in other units can act', () => {
    const me = { is_super_admin: false, permissions: [], all_permissions: ['vice_approver_1'], unit_roles: [{ unit_id: 2 }] };
    expect(canAct(me)).toBe(true);
    expect(otherUnitsOf(me)).toEqual([{ unit_id: 2 }]);
    expect(canAct({ is_super_admin: false, permissions: [] })).toBe(false);
  });
});

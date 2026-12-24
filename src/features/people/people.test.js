import { describe, expect, it } from 'vitest';

import { attachCommanderGrants, mergeHolderBatches, campHoldersOnly, campUsersOnly, COMMANDER_LOOKUPS_MAX, compareByName, INACTIVE_TAB, managerScope, loadAllPages, mergeRoleHolders, personFromUser, totalText } from './people';

const user = (patch) => ({
  uuid: 'u1',
  name: 'דניאל יצחק קם',
  personal_number: '99815386',
  personal_id: '315552810',
  phone: '0535215312',
  unit_id: 1,
  unit_name: 'H',
  department_id: null,
  department_name: null,
  roles: [],
  permissions: [],
  ...patch,
});

describe('personFromUser', () => {
  it('groups the permissions by role and keeps where the person sits', () => {
    const person = personFromUser(
      user({
        unit_name: 'N',
        department_name: 'לוגיסטיקה',
        roles: [{ id: 3, name: 'approver', display_name: 'מפקד תחום' }],
        permissions: [
          { id: 1, name: 'approver_3', display_name: 'x' },
          { id: 2, name: 'approver_1', display_name: 'x' },
          { id: 3, name: 'user_1', display_name: 'x' },
        ],
      }),
    );
    expect(person.grants).toEqual([
      { role: 'approver', bookingTypeIds: [1, 3] },
      { role: 'user', bookingTypeIds: [1] },
    ]);
    expect(person.affiliation).toEqual({ unitName: 'N' });
    expect(person.isSuperAdmin).toBe(false);
  });

  it('reads the department as { id, name }, and null when the person has none', () => {
    expect(personFromUser(user({ department_id: 7, department_name: 'לוגיסטיקה' })).department).toEqual({ id: 7, name: 'לוגיסטיקה' });
    expect(personFromUser(user()).department).toBeNull();
    expect(personFromUser(user({ department_id: 5, department_name: null })).department).toEqual({ id: 5, name: null });
  });

  it('marks the super admin and copes with a person known by ID number only', () => {
    const person = personFromUser(user({ name: null, personal_number: null, roles: [{ id: 1, name: 'super_admin', display_name: 'מנהל מערכת' }] }));
    expect(person.isSuperAdmin).toBe(true);
    expect(person.canManage).toBe(true);
    expect(person.name).toBeNull();
    expect(person.personalNumber).toBeNull();
    expect(person.personalId).toBe('315552810');
  });

  it('marks a person the Vatican sync made inactive, who cannot be managed', () => {
    const person = personFromUser(user({ is_deleted: true, can_manage: false }));
    expect(person.isDeleted).toBe(true);
    expect(person.canManage).toBe(false);
    expect(person.grants).toEqual([]);
    expect(personFromUser(user()).isDeleted).toBe(false);
    expect(personFromUser(user({ is_deleted: false })).isDeleted).toBe(false);
  });
});

const approver = (uuid, name, roles) => ({
  uuid,
  full_name: name,
  personal_number: uuid,
  phone: null,
  permissions: roles.map(([role, id]) => ({ booking_type_id: id, role, display_name: 'x', icon: null })),
});
const admin = (uuid, name) => ({ uuid, full_name: name, personal_number: uuid });

describe('mergeRoleHolders', () => {
  it('lists approvers and commanders once each, alphabetically; the commanders list does not say which command they hold', () => {
    const rows = mergeRoleHolders([approver('2', 'דניאל', [['approver', 1]]), approver('3', 'אורי', [['vice_approver', 2]])], [admin('1', 'נתנאל'), admin('3', 'אורי')]);
    expect(rows.map((row) => row.name)).toEqual(['אורי', 'דניאל', 'נתנאל']);
    expect(rows.find((row) => row.uuid === '3')?.grants.map((grant) => grant.role)).toEqual(['commander', 'vice_approver']);
    expect(rows.find((row) => row.uuid === '1')?.grants).toEqual([{ role: 'commander', bookingTypeIds: null }]);
    expect(rows.every((row) => row.affiliation === null)).toBe(true);
  });

  it('shows a super admin of the commanders list as one, to be seen only and with no command of a domain', () => {
    const root = { ...admin('9', 'שירה'), is_super_admin: true, can_manage: false };
    const rows = mergeRoleHolders([{ ...approver('8', 'גיל', [['approver', 1]]), is_super_admin: true, can_manage: false }], [root, { ...admin('1', 'נתנאל'), is_super_admin: false, can_manage: true }, { ...admin('8', 'גיל'), is_super_admin: true, can_manage: false }]);
    const by = (uuid) => rows.find((row) => row.uuid === uuid);
    expect(rows).toHaveLength(3);
    expect(by('9')).toMatchObject({ isSuperAdmin: true, canManage: false, grants: [] });
    expect(by('1')).toMatchObject({ isSuperAdmin: false, canManage: true, grants: [{ role: 'commander', bookingTypeIds: null }] });
    expect(by('8')).toMatchObject({ isSuperAdmin: true, canManage: false });
    expect(by('8').grants.map((grant) => grant.role)).toEqual(['approver']);
  });

  it('does not repeat a commander twice', () => {
    expect(mergeRoleHolders([], [admin('1', 'נתנאל'), admin('1', 'נתנאל')])).toHaveLength(1);
  });

  it('reads the unit each row carries, and leaves it unknown for a row without one', () => {
    const rows = mergeRoleHolders(
      [{ ...approver('2', 'דניאל', [['approver', 1]]), unit_name: 'חט"ל' }],
      [{ ...admin('1', 'נתנאל'), unit_name: null }],
    );
    expect(rows.find((row) => row.uuid === '2')?.affiliation).toEqual({ unitName: 'חט"ל' });
    expect(rows.find((row) => row.uuid === '1')?.affiliation).toBeNull();
  });

  it('carries the phone of a get-approvers row and leaves it unknown for a commanders-list row', () => {
    const rows = mergeRoleHolders([{ ...approver('2', 'דניאל', [['approver', 1]]), phone: '0531234567' }], [admin('1', 'נתנאל')]);
    expect(rows.find((row) => row.uuid === '2')?.phone).toBe('0531234567');
    expect(rows.find((row) => row.uuid === '1')?.phone).toBeUndefined();
  });

  it('keeps the department of a get-approvers row (the list carries it; the commanders list does not)', () => {
    const rows = mergeRoleHolders(
      [{ ...approver('2', 'דניאל', [['transportation_control_officer', 8]]), department_id: 5, department_name: 'לי"ד' }],
      [admin('1', 'נתנאל')],
    );
    expect(rows.find((row) => row.uuid === '2')?.department).toEqual({ id: 5, name: 'לי"ד' });
    expect(rows.find((row) => row.uuid === '1')?.department).toBeNull();
  });
});

describe('attachCommanderGrants', () => {
  const rows = mergeRoleHolders([approver('3', 'אורי', [['vice_approver', 2]])], [admin('1', 'נתנאל'), admin('2', 'טל'), admin('3', 'אורי')]);
  const records = {
    1: user({ uuid: '1', permissions: [{ name: 'admin_1' }, { name: 'admin_2' }, { name: 'user_1' }] }),
    2: user({ uuid: '2', permissions: [{ name: 'admin_ict_20' }, { name: 'admin_ict_21' }] }),
  };

  it('names each commander\'s command from their record: the camp\'s or the service desk\'s, with its domains', async () => {
    const named = await attachCommanderGrants(rows, async (row) => records[row.uuid] ?? null);
    expect(named.find((row) => row.uuid === '1')?.grants).toEqual([{ role: 'admin', bookingTypeIds: [1, 2] }]);
    expect(named.find((row) => row.uuid === '2')?.grants).toEqual([{ role: 'admin_ict', bookingTypeIds: [20, 21] }]);
    expect(named.find((row) => row.uuid === '3')?.grants.map((grant) => grant.role)).toEqual(['commander', 'vice_approver']);
    expect(named).not.toBe(rows);
  });

  it('takes the phone off the record it already read, which the commanders list does not carry', async () => {
    const named = await attachCommanderGrants(rows, async (row) => records[row.uuid] ?? null);
    expect(named.find((row) => row.uuid === '1')?.phone).toBe('0535215312');
    expect(named.find((row) => row.uuid === '3')?.phone).toBeNull();
    const unread = await attachCommanderGrants(rows, async () => null);
    expect(unread.find((row) => row.uuid === '1')?.phone).toBeUndefined();
  });

  it('reads nothing when the list is too long, or when a lookup fails', async () => {
    const many = mergeRoleHolders([], Array.from({ length: COMMANDER_LOOKUPS_MAX + 1 }, (_, i) => admin(String(i), `מפקד ${i}`)));
    let asked = 0;
    expect(await attachCommanderGrants(many, async () => { asked++; return null; })).toBe(many);
    expect(asked).toBe(0);
    const failing = await attachCommanderGrants(rows, async () => { throw new Error('down'); });
    expect(failing.find((row) => row.uuid === '1')?.grants).toEqual([{ role: 'commander', bookingTypeIds: null }]);
  });
});

describe('roles in other units', () => {
  const there = (role, id) => [{ unit_id: 9, unit_name: 'אחרת', roles: [{ booking_type_id: id, role }] }];

  it('carries them from both lists, apart from the own-unit grants', () => {
    const person = personFromUser(user({ unit_roles: there('approver', 3) }));
    expect(person.grants).toEqual([]);
    expect(person.unitRoles).toMatchObject([{ unitId: 9, own: false, grants: [{ role: 'approver', bookingTypeIds: [3] }] }]);
    const [holder] = mergeRoleHolders([{ ...approver('2', 'דניאל', []), unit_id: 9, unit_roles: there('approver', 3) }], []);
    expect(holder.unitRoles[0].own).toBe(true);
  });

  it('a camp commander sees only the camp ones, and keeps a person who holds nothing else', () => {
    const holders = mergeRoleHolders([{ ...approver('camp', 'א', []), unit_roles: there('approver', 3) }, { ...approver('ict', 'ב', []), unit_roles: there('ict_handler', 20) }], []);
    expect(campHoldersOnly(holders).map((row) => row.uuid)).toEqual(['camp']);
  });

  it('does not show a commander of another unit as a commander of their own', async () => {
    const rows = mergeRoleHolders([], [{ ...admin('1', 'נתנאל'), unit_roles: there('admin', 3) }]);
    const [named] = await attachCommanderGrants(rows, async () => user({ uuid: '1', permissions: [{ name: 'user_1' }] }));
    expect(named.grants).toEqual([]);
    expect(named.unitRoles).toHaveLength(1);
  });

  it('claims no own command it cannot know of: a failed lookup, or too many commanders to look up', async () => {
    const elsewhere = { ...admin('x', 'רון'), unit_roles: there('admin', 3) };
    const failing = await attachCommanderGrants(mergeRoleHolders([], [elsewhere, admin('1', 'נתנאל')]), async () => null);
    expect(failing.find((row) => row.uuid === 'x').grants).toEqual([]);
    expect(failing.find((row) => row.uuid === '1').grants).toEqual([{ role: 'commander', bookingTypeIds: null }]);
    const many = mergeRoleHolders([], [elsewhere, ...Array.from({ length: COMMANDER_LOOKUPS_MAX }, (_, i) => admin(String(i), `מפקד ${i}`))]);
    expect((await attachCommanderGrants(many, async () => null)).find((row) => row.uuid === 'x').grants).toEqual([]);
  });

  it('keeps the approver roles of such a person, and still finds an own command by lookup', async () => {
    const [merged] = mergeRoleHolders([{ ...approver('x', 'רון', [['approver', 1]]), unit_roles: there('admin', 3) }], [{ ...admin('x', 'רון'), unit_roles: there('admin', 3) }]);
    expect(merged.grants.map((grant) => grant.role)).toEqual(['approver']);
    const [named] = await attachCommanderGrants(mergeRoleHolders([], [{ ...admin('x', 'רון'), unit_roles: there('admin', 3) }]), async () => user({ permissions: [{ name: 'admin_1' }] }));
    expect(named.grants).toEqual([{ role: 'admin', bookingTypeIds: [1] }]);
  });
});

describe('compareByName', () => {
  it('puts the people without a name last', () => {
    const names = [{ name: null }, { name: 'ב' }, { name: 'א' }].sort(compareByName).map((row) => row.name);
    expect(names).toEqual(['א', 'ב', null]);
  });
});

describe('loadAllPages', () => {
  const pageOf = (size, page) => Array.from({ length: size }, (_, i) => `${page}-${i}`);

  it('reads pages until one is not full', async () => {
    const asked = [];
    const rows = await loadAllPages(
      async (page) => {
        asked.push(page);
        return page < 3 ? pageOf(4, page) : pageOf(2, page);
      },
      { pageSize: 4 },
    );
    expect(asked).toEqual([1, 2, 3]);
    expect(rows).toHaveLength(10);
  });

  it('stops after one request when the first page is short or missing', async () => {
    expect(await loadAllPages(async () => pageOf(3, 1), { pageSize: 20 })).toHaveLength(3);
    expect(await loadAllPages(async () => undefined)).toEqual([]);
  });

  it('reads past 10 pages (200 people) to the last one', async () => {
    const pageOf = (length) => Array.from({ length }, (_, index) => ({ id: index }));
    const rows = await loadAllPages(async (page) => (page <= 14 ? pageOf(20) : pageOf(7)));
    expect(rows).toHaveLength(14 * 20 + 7);
  });

  it('never asks for more than maxPages', async () => {
    let calls = 0;
    await loadAllPages(
      async (page) => {
        calls++;
        return pageOf(5, page);
      },
      { pageSize: 5, maxPages: 3 },
    );
    expect(calls).toBe(3);
  });
});

describe('campHoldersOnly (a camp commander sees only the מפקדת מחנה role holders)', () => {
  const person = (uuid, grants) => ({ uuid, name: uuid, grants });

  it('drops a person whose roles are all ביטחון מידע / תקשוב', () => {
    const rows = campHoldersOnly([
      person('ict', [{ role: 'admin_ict', bookingTypeIds: [20, 21, 22] }]),
      person('infosec', [{ role: 'infosec_officer', bookingTypeIds: [14, 15, 16] }]),
      person('camp', [{ role: 'approver', bookingTypeIds: [1, 2] }]),
    ]);
    expect(rows.map((row) => row.uuid)).toEqual(['camp']);
  });

  it('keeps a person with camp roles but shows only those', () => {
    const [row] = campHoldersOnly([person('mixed', [{ role: 'vice_approver', bookingTypeIds: [8, 11, 22, 23] }, { role: 'ict_handler', bookingTypeIds: [20] }])]);
    expect(row.grants).toEqual([{ role: 'vice_approver', bookingTypeIds: [8, 11] }]);
  });

  it('keeps the camp commanders (their grant names no domain)', () => {
    expect(campHoldersOnly([person('admin', [{ role: 'admin', bookingTypeIds: null }])])).toHaveLength(1);
  });
});

describe('campUsersOnly (everyone, as a camp commander sees them)', () => {
  const person = (uuid, grants) => ({ uuid, name: uuid, grants });

  it('drops nobody - the server sent only the people under them, and counted them - and shows only the camp roles', () => {
    const rows = campUsersOnly([
      person('none', []),
      person('mixed', [{ role: 'approver', bookingTypeIds: [1, 14] }]),
      person('requester', [{ role: 'user', bookingTypeIds: [20, 21] }]),
    ]);
    expect(rows.map((row) => row.uuid)).toEqual(['none', 'mixed', 'requester']);
    expect(rows.map((row) => row.grants)).toEqual([[], [{ role: 'approver', bookingTypeIds: [1] }], []]);
  });
});

describe('managerScope (whose domains a system commander sees people on)', () => {
  const people = [
    { uuid: 'ict', name: 'a', isSuperAdmin: false, grants: [{ role: 'vice_approver', bookingTypeIds: [21] }] },
    { uuid: 'camp', name: 'b', isSuperAdmin: false, grants: [{ role: 'approver', bookingTypeIds: [1] }] },
    { uuid: 'infosec', name: 'c', isSuperAdmin: false, grants: [{ role: 'infosec_officer', bookingTypeIds: [15] }] },
  ];
  const seen = (me) => campHoldersOnly(people, managerScope(me)).map((person) => person.uuid);

  it('gives each commander their own system and none of the others (is_admin is now true for all three)', () => {
    expect(seen({ is_admin: true, is_ict_admin: true })).toEqual(['ict']);
    expect(seen({ is_admin: true, is_infosec_admin: true })).toEqual(['infosec']);
    expect(seen({ is_admin: true })).toEqual(['camp']);
    expect(seen({ is_ict_admin: true })).toEqual(['ict']);
  });

  it('reads a commander of two systems off commanded_booking_types, which the flags alone cannot say', () => {
    expect(seen({ is_admin: true, is_ict_admin: true, commanded_booking_types: [1, 21] })).toEqual(['ict', 'camp']);
    expect(seen({ is_admin: true, is_infosec_admin: true, commanded_booking_types: [15, 21] })).toEqual(['ict', 'infosec']);
  });

  it('counts תיקיות רשת (26) among the ICT commander domains', () => {
    const folders = [{ uuid: 'folders', name: 'c', isSuperAdmin: false, grants: [{ role: 'vice_approver', bookingTypeIds: [26] }] }];
    expect(campHoldersOnly(folders, managerScope({ is_ict_admin: true })).map((p) => p.uuid)).toEqual(['folders']);
    expect(campHoldersOnly(folders, managerScope({ is_admin: true })).map((p) => p.uuid)).toEqual([]);
  });
});

describe('the inactive tab', () => {
  it('names the tab and says who is in it', () => {
    expect(INACTIVE_TAB.label).toBe('משתמשים לא פעילים');
    expect(INACTIVE_TAB.note).toContain('Vatican');
    expect(totalText(3, 'משתמש לא פעיל', 'משתמשים לא פעילים')).toBe('סה"כ 3 משתמשים לא פעילים');
    expect(totalText(1, 'משתמש לא פעיל', 'משתמשים לא פעילים')).toBe('סה"כ משתמש לא פעיל אחד');
  });
});

describe('mergeHolderBatches', () => {
  const approver = (uuid, name, role = 'approver', id = 1) => ({ uuid, full_name: name, permissions: [{ role, booking_type_id: id }] });

  it('appends each batch in its own name order, so rows on screen never move', () => {
    const rows = mergeHolderBatches([[approver('b', 'ב'), approver('d', 'ד')], [approver('a', 'א'), approver('c', 'ג')]], []);
    expect(rows.map((row) => row.uuid)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('gives a person met again in a later batch only the grants they lacked', () => {
    const rows = mergeHolderBatches([[approver('a', 'א')], [approver('a', 'א', 'vice_approver', 2)]], []);
    expect(rows).toHaveLength(1);
    expect(rows[0].grants.map((grant) => grant.role)).toEqual(['approver', 'vice_approver']);
  });

  it('merges the commanders into the first batch and takes their exact grants', () => {
    const exact = new Map([['k', { grants: [{ role: 'admin', bookingTypeIds: [1] }], phone: '050' }]]);
    const rows = mergeHolderBatches([[approver('a', 'א')]], [{ uuid: 'k', full_name: 'כ' }], exact);
    expect(rows.find((row) => row.uuid === 'k')).toMatchObject({ grants: [{ role: 'admin', bookingTypeIds: [1] }], phone: '050' });
  });
});

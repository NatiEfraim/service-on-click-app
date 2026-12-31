import { describe, expect, it } from 'vitest';

import { actionLabel, changedFields, fieldLabel, mergeOneSave, rankGroupText } from './labels';

const change = (id, at, before, after, extra = {}) => ({
  id, occurred_at: at, action: 'user.permissions.change', result: 'success', actor_id: '1', entity_id: '9', reason: 'r',
  before: { permissions: before }, after: { permissions: after }, ...extra,
});

describe('names on the history page', () => {
  // every action and field that the API writes into the history and that used to be shown in English
  it.each([
    'dashboard.view', 'user.return', 'user.details.change', 'user.view_as', 'config.field.rename', 'config.field.required', 'config.attachments.required', 'config.supplier_details.required',
    'config.guidelines.upload', 'config.form_template.upload', 'org.unit.delete', 'org.unit.booking_types', 'org.unit.people_by_rank', 'org.department.booking_types',
    'sync.outbound.sent', 'sync.outbound.failed', 'sync.outbound.blocked',
  ])('%s has a Hebrew name', (action) => {
    expect(actionLabel(action)).toMatch(/^[א-ת" ]+$/);
  });

  it.each(['personal_id', 'phone', 'contact_phone', 'rank_id', 'is_required', 'requires_attachment', 'field_display_name', 'booking_type_ids', 'original_name', 'application_name', 'is_active', 'types', 'internal_status_id', 'apply_to', 'groups'])('the field %s has a Hebrew name', (key) => {
    expect(fieldLabel(key)).toMatch(/^[א-ת" ]+$/);
  });

  it('names the settings of a domain as the sentences of a request do', () => {
    expect(fieldLabel('stock_cars')).toBe('רכבים');
    expect(fieldLabel('minimum_advance_days')).toBe('ימים מינימום להזמנה מראש');
    // hours in the older records, days in the newer ones: so the name has no unit
    expect(fieldLabel('bookings_limit_time')).toBe('הגבלת זמני הזמנות');
  });

  it('shows a name it does not know as it is', () => {
    expect(actionLabel('something.new')).toBe('something.new');
    expect(fieldLabel('something_new')).toBe('something_new');
  });
});

describe('rankGroupText', () => {
  it('writes one group of ranks as a sentence', () => {
    const roles = [{ role: 'רמ"ד תו"ב', booking_types: ['רכב שיתופי', 'מזון מחוץ ליחידה'] }, { role: 'משתמש', booking_types: ['בינוי'] }];
    expect(rankGroupText({ ranks: ['סגן', 'סרן'], department: 'רפואה', roles })).toBe('סגן, סרן: רמ"ד תו"ב (רכב שיתופי, מזון מחוץ ליחידה), משתמש (בינוי), מחלקת רפואה');
    expect(rankGroupText({ ranks: ['סגן'], department: null, roles: [] })).toBe('סגן: בלי הרשאות בתחומי מפקדת המחנה');
  });
});

describe('changedFields', () => {
  it('gives every value that was filled together with a move a row of its own', () => {
    const before = { status_id: 3, version: 1, values: { 'מספר אסמכתא': null } };
    const after = { status_id: 5, version: 1, values: { 'מספר אסמכתא': '4711' } };
    expect(changedFields(before, after)).toEqual([
      { key: 'status_id', before: 3, after: 5 },
      { key: 'מספר אסמכתא', before: null, after: '4711' },
    ]);
  });

  it('works when only one side has values, or none of them', () => {
    expect(changedFields({ status_id: 101 }, { status_id: 102, values: { 'מקום': 'בניין 4' } }).map((row) => row.key)).toEqual(['status_id', 'מקום']);
    expect(changedFields(null, { name: 'א' })).toEqual([{ key: 'name', before: undefined, after: 'א' }]);
    expect(changedFields({ name: 'א' }, { name: 'א' })).toEqual([]);
  });
});

describe('mergeOneSave', () => {
  it('makes the two requests of one save one row, from the first before to the last after', () => {
    const rows = [change(2, '2026-11-05T10:00:02Z', ['a'], ['b']), change(1, '2026-11-05T10:00:00Z', ['a', 'x'], ['a'])];
    const merged = mergeOneSave(rows);
    expect(merged).toHaveLength(1);
    expect(merged[0].before.permissions).toEqual(['a', 'x']);
    expect(merged[0].after.permissions).toEqual(['b']);
    expect(merged[0].occurred_at).toBe('2026-11-05T10:00:02Z');
  });

  it('never chains a third record onto a merged save', () => {
    const rows = [change(3, '2026-11-05T10:00:10Z', [], []), change(2, '2026-11-05T10:00:05Z', [], []), change(1, '2026-11-05T10:00:00Z', [], [])];
    expect(mergeOneSave(rows)).toHaveLength(2);
  });

  it('keeps saves with another reason or another person apart', () => {
    const rows = [change(2, '2026-11-05T10:00:01Z', [], [], { reason: 'other' }), change(1, '2026-11-05T10:00:00Z', [], [])];
    expect(mergeOneSave(rows)).toHaveLength(2);
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MOBILE_PHONE_HINT } from '@/lib/mobileSync';
import { IdNumberField } from './IdNumberField';
import { ID_NUMBER_HINT } from './newUser';
import { PhoneField } from './PhoneField';
import { RankField } from './RankField';
import { vaticanFields } from './userDetails';
import { PHONE_LOCKED_HINT } from './userDepartment';

const SAP = 'נתון נגזר מהמערכת SAP';
const html = (component, props) =>
  renderToStaticMarkup(createElement(QueryClientProvider, { client: new QueryClient() }, createElement(component, { value: '', onChange: () => {}, ...props })));

const person = { name: 'דנה כהן', personal_number: '1234567', personal_id: '034879304', phone: '0541234567', is_rank_from_vatican: true, is_unit_from_vatican: true, is_added_by_hand: false };

describe('vaticanFields (which details of a person came from Vatican)', () => {
  it('marks every detail that is filled in', () => {
    expect(vaticanFields(person)).toEqual({ personalNumber: true, idNumber: true, name: true, phone: true, rank: true, unit: true });
  });

  it('marks no detail of a person who was added by hand', () => {
    expect(vaticanFields({ ...person, is_added_by_hand: true, is_rank_from_vatican: false, is_unit_from_vatican: false }))
      .toEqual({ personalNumber: false, idNumber: false, name: false, phone: false, rank: false, unit: false });
  });

  it('does not mark an empty detail, nor a rank or a unit that was chosen on the site', () => {
    expect(vaticanFields({ ...person, phone: ' ', personal_id: null, is_rank_from_vatican: false, is_unit_from_vatican: false }))
      .toEqual({ personalNumber: true, idNumber: false, name: true, phone: false, rank: false, unit: false });
  });

  it('marks nothing of a person who came from a file with only an ID number', () => {
    expect(vaticanFields({ name: null, personal_number: null, personal_id: '034879304', phone: null, is_added_by_hand: false }).idNumber).toBe(false);
  });

  it('marks nothing while the person is still loading', () => {
    expect(Object.values(vaticanFields(undefined))).toEqual([false, false, false, false, false, false]);
  });
});

describe('the fields of a person', () => {
  it('phone: the label alone when it came from Vatican, the hint alone when it did not', () => {
    const given = html(PhoneField, { value: '0541234567', disabled: true, fromVatican: true });
    expect(given).toContain(SAP);
    expect(given).not.toContain('רשות');
    expect(given).not.toContain(MOBILE_PHONE_HINT);

    const typed = html(PhoneField, { value: '0541234567', disabled: true, hint: PHONE_LOCKED_HINT });
    expect(typed).not.toContain(SAP);
    expect(typed).toContain(PHONE_LOCKED_HINT);
    expect(PHONE_LOCKED_HINT).not.toContain('Vatican');
  });

  it('ID number: the label on a locked number from Vatican, the usual hint on an open box', () => {
    expect(html(IdNumberField, { value: '034879304', open: false, fromVatican: true })).toContain(SAP);
    const open = html(IdNumberField, { open: true });
    expect(open).not.toContain(SAP);
    expect(open).toContain(ID_NUMBER_HINT);
  });

  it('rank: the label only when Vatican gave the rank', () => {
    expect(html(RankField, { vaticanRank: 'סרן' })).toContain(SAP);
    expect(html(RankField, { vaticanRank: null })).not.toContain(SAP);
    expect(html(RankField, { vaticanRank: null, readOnly: true, rankName: 'סרן' })).not.toContain(SAP);
  });
});

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PhoneInput, PhoneText } from './Phone';
import { RequesterRows } from '@/components/booking/RequesterRows';

const html = (component, props) => renderToStaticMarkup(createElement(component, props));

describe('PhoneText', () => {
  it('writes the number with a dash, left to right, on one line', () => {
    const markup = html(PhoneText, { value: '0533152523' });
    expect(markup).toContain('>053-3152523<');
    expect(markup).toContain('class="ltr"');
    expect(markup).toContain('white-space:nowrap');
  });

  it('writes a long dash when there is no number', () => {
    expect(html(PhoneText, { value: null })).toContain('>—<');
  });
});

describe('PhoneInput', () => {
  const input = (props) => html(PhoneInput, { value: '', onChange: () => {}, ...props });

  it('shows the dash over a value of plain digits', () => {
    expect(input({ value: '0533152523' })).toContain('value="053-3152523"');
    expect(input({ value: undefined })).toContain('value=""');
  });

  it('shows a locked number the way every other screen does, and an open one digit for digit', () => {
    for (const stored of ['531234567', '972531234567', '0531234567']) expect(input({ value: stored, disabled: true })).toContain('value="053-1234567"');
    expect(input({ value: '531234567' })).toContain('value="531234567"');
  });

  it('keeps the dash of a short number while the box is locked for saving', () => {
    expect(input({ value: '0531' })).toContain('value="053-1"');
    expect(input({ value: '0531', disabled: true })).toContain('value="053-1"');
  });

  it('drops a length limit meant for the digits, which would cut the last one off', () => {
    expect(input({ value: '053315252', maxLength: 10 })).not.toMatch(/maxlength/i);
  });

  it('passes on what a field needs', () => {
    const markup = input({ id: 'rq-7', disabled: true, 'aria-invalid': true, style: { width: 150 } });
    for (const part of ['id="rq-7"', 'disabled=""', 'aria-invalid="true"', 'width:150px', 'class="input"', 'type="tel"', 'dir="ltr"']) expect(markup).toContain(part);
  });
});

describe('RequesterRows', () => {
  it('puts the dash in the phone and never in the identity number, even one that looks like a landline', () => {
    const markup = html(RequesterRows, { name: 'בדיקה', personalNumber: '9802982', personalId: '034879304', phone: '0549743172' });
    expect(markup).toContain('>054-9743172<');
    expect(markup).toContain('>034879304<');
    expect(markup).toContain('>9802982<');
  });

  it('leaves the row out when there is no phone', () => {
    expect(html(RequesterRows, { name: 'בדיקה', phone: '' })).not.toContain('טלפון');
  });
});

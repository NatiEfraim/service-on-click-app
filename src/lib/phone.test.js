import { describe, expect, it } from 'vitest';

import { editPhone, fmtPhone, isPhoneKey, typedPhone } from './phone';

describe('fmtPhone', () => {
  it('puts the dash after the area code of a mobile, a landline and an 07X number', () => {
    expect(fmtPhone('0533152523')).toBe('053-3152523');
    expect(fmtPhone('0542125262')).toBe('054-2125262');
    expect(fmtPhone('037371111')).toBe('03-7371111');
    expect(fmtPhone('0721234567')).toBe('072-1234567');
  });

  it('gives one dash to a number that was stored with separators', () => {
    for (const stored of ['053-3152523', '053-315-2523', '053 315 2523', '(053) 3152523', ' 0533152523 ']) expect(fmtPhone(stored)).toBe('053-3152523');
    expect(fmtPhone('03-7371111')).toBe('03-7371111');
  });

  it('reads the forms the server reads as the same number', () => {
    for (const stored of ['972533152523', '+972-53-3152523', '533152523', 533152523]) expect(fmtPhone(stored)).toBe('053-3152523');
  });

  it('shows anything else exactly as it is stored', () => {
    for (const stored of ['053-3152523 שלוחה 4', '03-7371111 / 03-7371112', '*2700', '1-800-400-400', '+1-279-774-7366', '053315252', '05331525231', '0612345678', '0373711112', 'אין']) expect(fmtPhone(stored)).toBe(stored);
  });

  it('is empty for no number, so the screen can write its own dash', () => {
    for (const nothing of [null, undefined, '', '  ']) expect(fmtPhone(nothing)).toBe('');
  });
});

describe('typedPhone', () => {
  it('adds the dash as soon as a digit follows the area code', () => {
    const steps = ['', '0', '05', '053', '0533', '053315252', '0533152523'];
    expect(steps.map(typedPhone)).toEqual(['', '0', '05', '053', '053-3', '053-315252', '053-3152523']);
    expect(['03', '037', '037371111'].map(typedPhone)).toEqual(['03', '03-7', '03-7371111']);
    expect(['07', '072', '0721'].map(typedPhone)).toEqual(['07', '072', '072-1']);
  });

  it('never shows a digit that the value does not have', () => {
    expect(typedPhone('533152523')).toBe('533152523');
    expect(typedPhone('9725331525')).toBe('9725331525');
    for (const value of ['1', '0612345678', '0373711112', '053315252']) expect(typedPhone(value).replace('-', '')).toBe(value);
  });

  it('shows a stored value the way every other screen does', () => {
    expect(typedPhone('03-7371111')).toBe('03-7371111');
    expect(typedPhone('+1-279-774-7366')).toBe('+1-279-774-7366');
    expect(typedPhone(null)).toBe('');
  });
});

describe('editPhone, the way a person uses the field', () => {
  const field = (digits = '') => ({ digits, shown: typedPhone(digits), caret: typedPhone(digits).length });
  const apply = (state, text, caret, forward) => editPhone(text, caret, { before: state.digits, forward });
  const insert = (state, text) => apply(state, state.shown.slice(0, state.caret) + text + state.shown.slice(state.caret), state.caret + text.length);
  const backspace = (state) => (state.caret ? apply(state, state.shown.slice(0, state.caret - 1) + state.shown.slice(state.caret), state.caret - 1) : state);
  const remove = (state) => (state.caret < state.shown.length ? apply(state, state.shown.slice(0, state.caret) + state.shown.slice(state.caret + 1), state.caret, true) : state);
  const at = (state, caret) => ({ ...state, caret });

  it('types a whole number: plain digits go out, the dash is only on the screen', () => {
    const seen = [];
    let state = field();
    for (const digit of '0533152523') {
      state = insert(state, digit);
      seen.push(state.shown);
      expect(state.caret).toBe(state.shown.length);
    }
    expect(seen).toEqual(['0', '05', '053', '053-3', '053-31', '053-315', '053-3152', '053-31525', '053-315252', '053-3152523']);
    expect(state.digits).toBe('0533152523');
  });

  it('erases all of it, from either end, without getting stuck on the dash', () => {
    let state = field('0533152523');
    for (let press = 0; press < 11; press += 1) state = backspace(state);
    expect(state).toEqual({ digits: '', shown: '', caret: 0 });

    state = at(field('0533152523'), 0);
    for (let press = 0; press < 11; press += 1) state = remove(state);
    expect(state).toEqual({ digits: '', shown: '', caret: 0 });

    state = at(field('0533152523'), 3);
    state = remove(remove(state));
    expect(state).toEqual({ digits: '053152523', shown: '053-152523', caret: 4 });
  });

  it('steps over the dash with backspace and then erases the digit before it', () => {
    const over = backspace(at(field('0533152523'), 4));
    expect(over).toEqual({ digits: '0533152523', shown: '053-3152523', caret: 3 });
    expect(backspace(over)).toEqual({ digits: '053152523', shown: '053-152523', caret: 2 });
  });

  it('keeps the cursor in place when a digit in the middle is corrected', () => {
    const erased = backspace(at(field('0533152523'), 7));
    expect(erased).toEqual({ digits: '053312523', shown: '053-312523', caret: 6 });
    expect(insert(erased, '9')).toEqual({ digits: '0533192523', shown: '053-3192523', caret: 7 });
    expect(insert(at(field('053315252'), 3), '9')).toEqual({ digits: '0539315252', shown: '053-9315252', caret: 5 });
  });

  it('refuses an eleventh digit instead of pushing the last one out', () => {
    expect(insert(field('0533152523'), '9')).toEqual(field('0533152523'));
    expect(insert(at(field('0533152523'), 6), '9')).toEqual(at(field('0533152523'), 6));
  });

  it('takes a pasted number whole, dash and all', () => {
    for (const pasted of ['053-3152523', '053-315-2523', '+972-53-315-2523', '972533152523', ' 053 3152523 ']) expect(insert(field(), pasted)).toEqual(field('0533152523'));
    expect(insert(field(), '03-7371111')).toEqual(field('037371111'));
  });

  it('ignores letters and signs', () => {
    expect(insert(field('0533'), 'א')).toEqual(field('0533'));
    expect(insert(field('053'), '-')).toEqual(field('053'));
  });

  it('starts from a number that was stored with its dash', () => {
    expect(editPhone('03-737111', 9, { before: '03-7371111' })).toEqual({ digits: '03737111', shown: '03-737111', caret: 9 });
    expect(editPhone('03-73711112', 11, { before: '03-7371111' }).digits).toBe('0373711112');
  });
});

describe('isPhoneKey', () => {
  it('knows the two keys the history and the settings use, and no identity number', () => {
    expect(['phone', 'contact_phone'].every(isPhoneKey)).toBe(true);
    expect(['personal_id', 'personal_number', 'unit_id', 'serial_number'].some(isPhoneKey)).toBe(false);
  });

  it('knows a detail that is kept under its Hebrew name', () => {
    expect(['טלפון הספק', 'מספר חמ"ל'].every(isPhoneKey)).toBe(true);
    expect(['מספר אסמכתא', 'מספר פק"א', 'שם הספק'].some(isPhoneKey)).toBe(false);
  });
});

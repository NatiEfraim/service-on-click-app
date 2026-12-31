import { describe, expect, it } from 'vitest';
import { fieldRules } from './form-fields';
import { draftChanges, draftProblems, draftText } from './useFieldsDraft';

const field = (key, extra = {}) => ({ key, label: key, typeName: 'text', value: null, editable: true, required: false, rules: fieldRules(null), ...extra });

describe('a draft of fields: what is shown, what is sent and what is wrong', () => {
  it('shows what was typed, and until then what is saved', () => {
    expect(draftText(field('a', { value: 7 }), {})).toBe('7');
    expect(draftText(field('a', { value: 7 }), { a: '' })).toBe('');
    expect(draftText(field('a'), {})).toBe('');
  });

  it('sends only what really changed, an emptied field too, and never a field that is only shown', () => {
    const fields = [field('same', { value: 'x' }), field('back', { value: 'y' }), field('new'), field('emptied', { value: 'z' }), field('locked', { value: '1', editable: false })];
    expect(draftChanges(fields, { back: 'y', new: 'n', emptied: '', locked: '2' })).toEqual({ new: 'n', emptied: '' });
    expect(draftChanges(fields, {})).toEqual({});
  });

  it('keeps what was typed when newer values arrive from the server', () => {
    const typed = { a: 'typed' };
    expect(draftText(field('a', { value: 'newer' }), typed)).toBe('typed');
    expect(draftChanges([field('a', { value: 'newer' }), field('b', { value: 'newer' })], typed)).toEqual({ a: 'typed' });
  });

  it('asks for a required field in a dialog, and lets a card be saved without it', () => {
    const fields = [field('must', { required: true, rules: { ...fieldRules(null), required: 'חסר' } }), field('other')];
    expect(draftProblems(fields, {})).toEqual({ must: 'חסר' });
    expect(draftProblems(fields, { must: '  ' })).toEqual({ must: 'חסר' });
    expect(draftProblems(fields, {}, { allowEmpty: true })).toEqual({});
    expect(draftProblems(fields, { must: '1' })).toEqual({});
  });

  it('checks the length and the kind, and not a field that is only shown', () => {
    const long = field('long', { rules: { ...fieldRules(null), max: 3 } });
    expect(draftProblems([long], { long: '1234' })).toEqual({ long: 'ניתן להזין עד 3 תווים' });
    expect(draftProblems([field('day', { typeName: 'date', value: 'x' })], {})).toEqual({ day: 'תאריך אינו תקין' });
    expect(draftProblems([field('shown', { required: true, editable: false })], {})).toEqual({});
  });
});

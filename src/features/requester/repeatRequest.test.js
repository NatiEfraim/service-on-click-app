import { afterEach, describe, expect, it } from 'vitest';
import { canRepeatRequest, clearRepeat, peekRepeat, rememberRepeat, repeatValues } from './repeatRequest';

afterEach(() => clearRepeat());

describe('order again', () => {
  it('is offered only outside מפקדת מחנה (infosec / ict types)', () => {
    expect(canRepeatRequest(14)).toBe(true);
    expect(canRepeatRequest(20)).toBe(true);
    expect(canRepeatRequest(1)).toBe(false);
    expect(rememberRepeat(1, [])).toBe(false);
  });
  it('keeps the values for the same type until cleared', () => {
    rememberRepeat(20, [{ form_field_id: 5, field_name: 'details', value: 'x' }, { form_field_id: 6, field_name: 'f', value: { a: 1 } }]);
    expect(peekRepeat(21)).toBeNull();
    expect(peekRepeat(20)).toEqual([{ form_field_id: 5, field_name: 'details', value: 'x' }]);
    clearRepeat();
    expect(peekRepeat(20)).toBeNull();
  });
  it('carries over only free text, not dates or personal fields', () => {
    const fields = [
      { id: 5, kind: 'textarea', fieldName: 'details' },
      { id: 6, kind: 'text', fieldName: 'start_date' },
      { id: 7, kind: 'select', fieldName: 'choice' },
    ];
    const previous = [
      { form_field_id: 5, field_name: 'details', value: 'old' },
      { form_field_id: 6, field_name: 'start_date', value: '2026-01-01' },
      { form_field_id: 7, field_name: 'choice', value: 'a' },
    ];
    expect(repeatValues(fields, previous)).toEqual({ 5: 'old' });
  });
});

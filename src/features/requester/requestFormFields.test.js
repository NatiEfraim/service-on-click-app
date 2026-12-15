import { describe, expect, it } from 'vitest';
import { fieldError } from './requestFormFields';

describe('select validation', () => {
  const field = { kind: 'select', required: true, rules: {}, options: [{ id: 1, name: 'Allowed', children: [] }] };

  it('rejects a stale choice removed by a dependent options filter', () => {
    expect(fieldError(field, '2')).not.toBe('');
    expect(fieldError(field, '1')).toBe('');
  });

  it('allows an empty optional choice but rejects an unknown nonempty choice', () => {
    expect(fieldError({ ...field, required: false }, '')).toBe('');
    expect(fieldError({ ...field, required: false }, '2')).not.toBe('');
  });
});

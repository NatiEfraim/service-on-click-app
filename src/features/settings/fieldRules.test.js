import { describe, expect, it } from 'vitest';

import { fieldNameError, optionCodeError, optionNameError } from './fieldRules';

const others = [{ field_display_name: 'שם אירוע' }, { field_display_name: 'Phone' }];

describe('fieldNameError', () => {
  it('accepts a plain Hebrew name', () => {
    expect(fieldNameError('בדיקה - בחירה', others)).toBeNull();
    expect(fieldNameError('כמות (יח׳) / ימים, 2"', others)).toBeNull();
  });

  it('wants 2 to 50 characters', () => {
    expect(fieldNameError('א', others)).toContain('בין 2 ל-50');
    expect(fieldNameError(' א ', others)).toContain('בין 2 ל-50');
    expect(fieldNameError('א'.repeat(51), others)).toContain('בין 2 ל-50');
    expect(fieldNameError('א'.repeat(50), others)).toBeNull();
  });

  it('refuses symbols the server refuses', () => {
    expect(fieldNameError('מחיר <b>', others)).toContain('אותיות, ספרות');
    expect(fieldNameError('שם;שדה', others)).toContain('אותיות, ספרות');
  });

  it('refuses the name of another field, whatever the case and spaces', () => {
    expect(fieldNameError(' שם אירוע ', others)).toBe('כבר קיים שדה בשם זה בטופס');
    expect(fieldNameError('PHONE', others)).toBe('כבר קיים שדה בשם זה בטופס');
  });
});

describe('optionNameError', () => {
  it('checks one option among its siblings', () => {
    expect(optionNameError('חדשה', ['ישנה'])).toBeNull();
    expect(optionNameError('  ', [])).toBe('יש להזין שם לאפשרות');
    expect(optionNameError('ישנה', ['ישנה'])).toBe('כבר קיימת אפשרות בשם זה');
    expect(optionNameError('א/ב', [])).toContain('בלי לוכסן');
    expect(optionNameError('א'.repeat(51), [])).toContain('עד 50');
    expect(optionNameError('מידה 38 (גדול), "אחר"', [])).toBeNull();
  });
});

describe('optionCodeError', () => {
  it('allows letters, digits, underscore and hyphen up to 50, or nothing unless required', () => {
    expect(optionCodeError('top_secret')).toBeNull();
    expect(optionCodeError('level-1')).toBeNull();
    expect(optionCodeError('')).toBeNull();
    expect(optionCodeError('', true)).toBe('יש להגדיר קוד לאפשרות בשדה זה');
    expect(optionCodeError('סודי')).toContain('אותיות באנגלית');
    expect(optionCodeError('a'.repeat(51))).toContain('עד 50');
  });
});

import { describe, expect, it } from 'vitest';
import {
  cleanCode,
  cleanCodeName,
  cleanCodeNum,
  cleanNameEn,
  CODE_ERROR,
  CODE_NAME_ERROR,
  CODE_NUM_ERROR,
  isUnnamed,
  NAME_CHARS_ERROR,
  NAME_EN_ERROR,
  NAME_LENGTH_ERROR,
  nameError,
  validateDepartment,
  validateExportCodes,
  validateUnit,
} from './rules';

describe('nameError', () => {
  it('accepts Hebrew, English, digits and the basic signs', () => {
    for (const name of ['בדיקה', 'כנף צפון', 'NASA', 'מחלקה 2', 'אגף א\'-ב', 'לוגיסטיקה / רכש', 'צוות "אלפא"']) {
      expect(nameError(name), name).toBeNull();
    }
  });

  it('wants 2 to 40 characters after trimming', () => {
    expect(nameError('א')).toBe(NAME_LENGTH_ERROR);
    expect(nameError('   ')).toBe(NAME_LENGTH_ERROR);
    expect(nameError('א'.repeat(41))).toBe(NAME_LENGTH_ERROR);
    expect(nameError('א'.repeat(40))).toBeNull();
  });

  it('refuses other signs', () => {
    expect(nameError('מחלקה <b>')).toBe(NAME_CHARS_ERROR);
    expect(nameError('מחלקה;')).toBe(NAME_CHARS_ERROR);
  });
});

describe('cleanCode', () => {
  it('keeps English letters only, upper case, at most three', () => {
    expect(cleanCode('t')).toBe('T');
    expect(cleanCode('a1b-cd')).toBe('ABC');
    expect(cleanCode('בדיקה')).toBe('');
  });
});

const OTHERS = [
  { code: 'H', name: 'H' },
  { code: 'N', name: 'NASA' },
];

describe('validateUnit', () => {
  it('accepts a new letter and name', () => {
    expect(validateUnit({ code: 'T', name: 'בדיקה' }, OTHERS)).toEqual({});
    expect(validateUnit({ code: 'tx', name: 'בדיקה' }, OTHERS)).toEqual({});
  });

  it('wants 1 to 3 English letters', () => {
    expect(validateUnit({ code: '', name: 'בדיקה' }, OTHERS).code).toBe(CODE_ERROR);
    expect(validateUnit({ code: 'ABCD', name: 'בדיקה' }, OTHERS).code).toBe(CODE_ERROR);
    expect(validateUnit({ code: '1', name: 'בדיקה' }, OTHERS).code).toBe(CODE_ERROR);
  });

  it('refuses a letter or a name another unit already has', () => {
    expect(validateUnit({ code: 'n', name: 'בדיקה' }, OTHERS).code).toBe('האות N כבר משויכת ליחידה אחרת');
    expect(validateUnit({ code: 'T', name: ' nasa ' }, OTHERS).name).toBe('כבר קיימת יחידה בשם זה');
  });

  it('reports both problems at once', () => {
    expect(Object.keys(validateUnit({ code: '', name: 'x' }, OTHERS)).sort()).toEqual(['code', 'name']);
  });
});

describe('validateDepartment', () => {
  it('accepts a new name and refuses a repeated one (any case, switched-off ones included)', () => {
    expect(validateDepartment('לוגיסטיקה', ['רכש'])).toBeNull();
    expect(validateDepartment(' רכש ', ['רכש'])).toBe('כבר קיימת ביחידה מחלקה בשם זה');
    expect(validateDepartment('logistics', ['Logistics'])).toBe('כבר קיימת ביחידה מחלקה בשם זה');
  });

  it('uses the name rules', () => {
    expect(validateDepartment('א', [])).toBe(NAME_LENGTH_ERROR);
  });
});

describe('validateExportCodes (the optional future-export fields)', () => {
  it('accepts empties (not set) and sane values', () => {
    expect(validateExportCodes({})).toEqual({});
    expect(validateExportCodes({ nameEn: '', codeName: '', codeNum: '' })).toEqual({});
    expect(validateExportCodes({ nameEn: 'North Wing 2.0', codeName: 'LOG_1-A', codeNum: '901' })).toEqual({});
    expect(validateExportCodes({ codeNum: '999999999' })).toEqual({});
  });

  it('refuses a bad English name (characters or over 100)', () => {
    expect(validateExportCodes({ nameEn: 'כנף' }).name_en).toBe(NAME_EN_ERROR);
    expect(validateExportCodes({ nameEn: 'a'.repeat(101) }).name_en).toBe(NAME_EN_ERROR);
  });

  it('refuses a bad code name (characters, spaces or over 10)', () => {
    expect(validateExportCodes({ codeName: 'LOG 1' }).code_name).toBe(CODE_NAME_ERROR);
    expect(validateExportCodes({ codeName: 'ABCDEFGHIJK' }).code_name).toBe(CODE_NAME_ERROR);
  });

  it('wants a positive number of at most nine digits for code_num', () => {
    expect(validateExportCodes({ codeNum: '0' }).code_num).toBe(CODE_NUM_ERROR);
    expect(validateExportCodes({ codeNum: '-5' }).code_num).toBe(CODE_NUM_ERROR);
    expect(validateExportCodes({ codeNum: '12a' }).code_num).toBe(CODE_NUM_ERROR);
    expect(validateExportCodes({ codeNum: '1000000000' }).code_num).toBe(CODE_NUM_ERROR);
  });

  it('reports each bad field under its own key', () => {
    expect(Object.keys(validateExportCodes({ nameEn: 'א', codeName: 'א', codeNum: 'x' })).sort()).toEqual(['code_name', 'code_num', 'name_en']);
  });
});

describe('the export-field input cleaners', () => {
  it('keep only what the server accepts, at the length it accepts', () => {
    expect(cleanNameEn('North Wing 2.0!@')).toBe('North Wing 2.0');
    expect(cleanCodeName('log 1*2345678901')).toBe('log1234567');
    expect(cleanCodeNum('12a34567890')).toBe('123456789');
  });
});

describe('isUnnamed', () => {
  it('is true while the name is still the letter', () => {
    expect(isUnnamed({ code: 'H', name: 'H' })).toBe(true);
    expect(isUnnamed({ code: 'H', name: 'חיל' })).toBe(false);
  });
});

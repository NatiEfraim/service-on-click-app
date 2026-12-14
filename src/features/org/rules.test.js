import { describe, expect, it } from 'vitest';
import {
  applicationIdChanged,
  cleanCode,
  APPLICATION_ID_ERROR,
  APPLICATION_ID_NO_DEFAULT_HINT,
  APPLICATION_NAME_ERROR,
  cleanApplicationId,
  cleanApplicationName,
  cleanNameEn,
  CODE_ERROR,
  isUnnamed,
  NAME_CHARS_ERROR,
  NAME_EN_ERROR,
  NAME_LENGTH_ERROR,
  nameError,
  NO_VATICAN_LINK,
  rowIdIsDefault,
  validateDepartment,
  validateApplicationFields,
  validateUnit,
  vaticanLinkConfirm,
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
    expect(validateUnit({ code: 't', name: 'בדיקה' }, OTHERS)).toEqual({});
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

describe('validateApplicationFields', () => {
  it('accepts empty and well-formed application fields', () => {
    expect(validateApplicationFields({})).toEqual({});
    expect(validateApplicationFields({ nameEn: '', applicationName: '', applicationId: '' })).toEqual({});
    expect(validateApplicationFields({ nameEn: 'North Wing 2.0', applicationName: 'לוגיסטיקה LOG_1-A', applicationId: '901' })).toEqual({});
    expect(validateApplicationFields({ applicationName: 'חט"ל / מטה' })).toEqual({});
    expect(validateApplicationFields({ applicationId: '9999' })).toEqual({});
  });

  it('refuses a bad English name (characters or over 100)', () => {
    expect(validateApplicationFields({ nameEn: 'כנף' }).name_en).toBe(NAME_EN_ERROR);
    expect(validateApplicationFields({ nameEn: 'a'.repeat(101) }).name_en).toBe(NAME_EN_ERROR);
  });

  it('refuses an application name with a character outside the list or longer than 40', () => {
    expect(validateApplicationFields({ applicationName: 'שם*אסור' }).application_name).toBe(APPLICATION_NAME_ERROR);
    expect(validateApplicationFields({ applicationName: 'a'.repeat(41) }).application_name).toBe(APPLICATION_NAME_ERROR);
  });

  it('wants a whole number from 1 to 9999 for application_id', () => {
    expect(validateApplicationFields({ applicationId: '1' })).toEqual({});
    expect(validateApplicationFields({ applicationId: '9999' })).toEqual({});
    expect(validateApplicationFields({ applicationId: 9999 })).toEqual({});
    expect(validateApplicationFields({ applicationId: '0' }).application_id).toBe(APPLICATION_ID_ERROR);
    expect(validateApplicationFields({ applicationId: '-5' }).application_id).toBe(APPLICATION_ID_ERROR);
    expect(validateApplicationFields({ applicationId: '12a' }).application_id).toBe(APPLICATION_ID_ERROR);
    expect(validateApplicationFields({ applicationId: '1.5' }).application_id).toBe(APPLICATION_ID_ERROR);
    expect(validateApplicationFields({ applicationId: '10000' }).application_id).toBe(APPLICATION_ID_ERROR);
    expect(validateApplicationFields({ applicationId: '999999999' }).application_id).toBe(APPLICATION_ID_ERROR);
    expect(APPLICATION_ID_ERROR).toBe('המזהה באפליקציה חייב להיות מספר שלם בין 1 ל-9999');
  });

  it('refuses a leading zero, as the server does', () => {
    expect(validateApplicationFields({ applicationId: '0009' }).application_id).toBe(APPLICATION_ID_ERROR);
  });

  it('takes an empty application id as the row id only while that id is in range', () => {
    expect(validateApplicationFields({ applicationId: '', rowId: 12 })).toEqual({});
    expect(validateApplicationFields({ applicationId: '', rowId: 9999 })).toEqual({});
    expect(validateApplicationFields({ applicationId: ' ', rowId: 12000 }).application_id).toBe(APPLICATION_ID_ERROR);
    expect(validateApplicationFields({ applicationId: '', rowId: 12000 }).application_id).toBe(APPLICATION_ID_ERROR);
    expect(validateApplicationFields({ applicationId: '5', rowId: 12000 })).toEqual({});
    expect(validateApplicationFields({ applicationId: '' })).toEqual({});
    expect(validateApplicationFields({ applicationId: '', rowId: undefined })).toEqual({});
  });

  it('reports every problem at once, under the keys the server uses', () => {
    expect(Object.keys(validateApplicationFields({ nameEn: 'א', applicationName: '*', applicationId: 'x' })).sort())
      .toEqual(['application_id', 'application_name', 'name_en']);
  });
});

describe('the export-field input cleaners', () => {
  it('keep only what the server accepts, at the length it accepts', () => {
    expect(cleanNameEn('North Wing 2.0!@')).toBe('North Wing 2.0');
    expect(cleanApplicationName('לוג 1*' + 'a'.repeat(50))).toBe(('לוג 1' + 'a'.repeat(50)).slice(0, 40));
    expect(cleanApplicationId('12a34567890')).toBe('1234');
  });

  it('drop the leading zeros of an application id but keep a lone 0 for the range error', () => {
    expect(cleanApplicationId('0009')).toBe('9');
    expect(cleanApplicationId('05')).toBe('5');
    expect(cleanApplicationId('000012345')).toBe('1234');
    expect(cleanApplicationId('0')).toBe('0');
    expect(cleanApplicationId('00')).toBe('0');
    expect(cleanApplicationId('10')).toBe('10');
    expect(cleanApplicationId('')).toBe('');
  });
});

describe('rowIdIsDefault', () => {
  it('lets the row id stand in for an empty input only while it is a valid application id', () => {
    expect(rowIdIsDefault(undefined)).toBe(true);
    expect(rowIdIsDefault(null)).toBe(true);
    expect(rowIdIsDefault(1)).toBe(true);
    expect(rowIdIsDefault(9999)).toBe(true);
    expect(rowIdIsDefault(10000)).toBe(false);
    expect(rowIdIsDefault(12000)).toBe(false);
    expect(APPLICATION_ID_NO_DEFAULT_HINT).toBe('המזהה של היחידה גבוה מ-9999, לכן יש להזין מזהה באפליקציה בין 1 ל-9999');
  });
});

describe('isUnnamed', () => {
  it('is true while the name is still the letter', () => {
    expect(isUnnamed({ code: 'H', name: 'H' })).toBe(true);
    expect(isUnnamed({ code: 'H', name: 'חיל' })).toBe(false);
  });
});

describe('linking a unit to Vatican', () => {
  it('asks before a link that cannot be changed, naming both units', () => {
    const asked = vaticanLinkConfirm('H', 'חט"ל 99');
    expect(asked.title).toBe('לקשר את היחידה ל-Vatican?');
    expect(asked.body).toBe('היחידה H תקושר ליחידה חט"ל 99 ב-Vatican. אחרי השמירה לא ניתן לשנות או לבטל את הקישור.');
    expect(asked.confirmLabel).toBe('קישור ושמירה');
  });

  it('offers "no link" as an empty choice, which sends nothing', () => {
    expect(NO_VATICAN_LINK).toEqual({ vatican_id: '', name: 'ללא קישור' });
  });
});

describe('applicationIdChanged', () => {
  it('treats typing the row id into an empty default as unchanged', () => {
    expect(applicationIdChanged('12', '', 12)).toBe(false);
    expect(applicationIdChanged(' ', '', 12)).toBe(false);
  });
  it('sees clear-then-retype of the same value as unchanged', () => {
    expect(applicationIdChanged('40', '40', 12)).toBe(false);
  });
  it('flags a real change', () => {
    expect(applicationIdChanged('41', '40', 12)).toBe(true);
    expect(applicationIdChanged('', '40', 12)).toBe(true);
    expect(applicationIdChanged('13', '', 12)).toBe(true);
  });
});

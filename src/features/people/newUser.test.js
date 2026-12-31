import { describe, expect, it } from 'vitest';
import { digitsOnly, fieldOfServerError, idNumberError, toNewUserBody, validateNewUser } from './newUser';

const valid = { fullName: 'בדיקה אלפא', personalNumber: '9990001', phone: '' };

describe('validateNewUser', () => {
  it('accepts a Hebrew name, a 7 or 8 digit number and no phone', () => {
    expect(validateNewUser(valid)).toEqual({});
    expect(validateNewUser({ ...valid, personalNumber: '99900012', phone: '0541234567' })).toEqual({});
    expect(validateNewUser({ ...valid, fullName: "בן-ציון ד'" })).toEqual({});
  });

  it('refuses a name that is empty, too long or not Hebrew', () => {
    expect(validateNewUser({ ...valid, fullName: '  ' }).fullName).toContain('שדה חובה');
    expect(validateNewUser({ ...valid, fullName: 'א'.repeat(31) }).fullName).toContain('30');
    expect(validateNewUser({ ...valid, fullName: 'Alpha' }).fullName).toBe('שם מלא יכול להכיל אותיות בעברית בלבד');
    expect(validateNewUser({ ...valid, fullName: 'בדיקה 2' }).fullName).toBe('שם מלא יכול להכיל אותיות בעברית בלבד');
  });

  it('does not judge a name or a phone that came from Vatican: nobody can correct them here', () => {
    const given = { ...valid, fullName: 'אביגיל שרה־רחל ' + 'א'.repeat(30), phone: '+1-279-774-7366' };
    expect(validateNewUser(given, { name: true, phone: true })).toEqual({});
    expect(Object.keys(validateNewUser(given, { name: true }))).toEqual(['phone']);
    expect(Object.keys(validateNewUser(given, { phone: true }))).toEqual(['fullName']);
    expect(validateNewUser({ ...given, personalNumber: '1' }, { name: true, phone: true }).personalNumber).toBeTruthy();
  });

  it('refuses a personal number that is not 7 or 8 digits', () => {
    expect(validateNewUser({ ...valid, personalNumber: '999000' }).personalNumber).toBe('מספר אישי אינו תקין');
    expect(validateNewUser({ ...valid, personalNumber: '999000123' }).personalNumber).toBe('מספר אישי אינו תקין');
    expect(validateNewUser({ ...valid, personalNumber: '99900a1' }).personalNumber).toBe('מספר אישי אינו תקין');
  });

  it('accepts a mobile, landline or 07X number, with or without a hyphen', () => {
    for (const phone of ['0543524993', '054-3524993', '037368839', '03-7368839', '0722345678', '072-2345678']) {
      expect(validateNewUser({ ...valid, phone })).toEqual({});
    }
  });

  it('refuses a number that cannot be an Israeli phone', () => {
    expect(validateNewUser({ ...valid, phone: '0612345678' }).phone).toBeTruthy();
    expect(validateNewUser({ ...valid, phone: '054123456' }).phone).toBeTruthy();
    expect(validateNewUser({ ...valid, phone: '+1-279-774-7366' }).phone).toBeTruthy();
    expect(validateNewUser({ ...valid, phone: '(754) 825-1913' }).phone).toBeTruthy();
  });
});

describe('idNumberError', () => {
  it('accepts an empty field and an ID number with a right last digit, also one that begins with 0', () => {
    for (const id of ['', undefined, '123456782', '000000018', '034879304']) expect(idNumberError(id)).toBe('');
  });

  it('refuses the same numbers as the API, with the same words', () => {
    for (const id of ['12345678', '1234567820', '12345678a']) expect(idNumberError(id)).toBe('תעודת זהות חייבת להכיל 9 ספרות, כולל אפס בהתחלה');
    for (const id of ['123456789', '123456783', '000000000']) expect(idNumberError(id)).toBe('מספר תעודת הזהות אינו תקין, יש לבדוק את הספרות');
  });

  it('is part of the check of the whole window', () => {
    expect(validateNewUser({ ...valid, idNumber: '123456782' })).toEqual({});
    expect(Object.keys(validateNewUser({ ...valid, idNumber: '123456783' }))).toEqual(['idNumber']);
  });
});

describe('digitsOnly', () => {
  it('keeps digits and cuts at the limit', () => {
    expect(digitsOnly('99 900-01a2', 8)).toBe('99900012');
    expect(digitsOnly('123456789', 8)).toBe('12345678');
  });
});

describe('toNewUserBody', () => {
  it('trims, turns an empty phone into null and sends the unit only when one was chosen', () => {
    expect(toNewUserBody({ fullName: ' בדיקה אלפא ', personalNumber: ' 9990001 ', phone: '' }, { departmentId: null })).toEqual({
      personal_number: '9990001',
      full_name: 'בדיקה אלפא',
      phone: null,
      department_id: null,
    });
    expect(toNewUserBody({ ...valid, phone: '0541234567' }, { unitId: 1, departmentId: 4 })).toEqual({
      personal_number: '9990001',
      full_name: 'בדיקה אלפא',
      phone: '0541234567',
      unit_id: 1,
      department_id: 4,
    });
  });

  it('sends the ID number only when one was typed', () => {
    expect(toNewUserBody({ ...valid, idNumber: '012345674' }, { departmentId: null }).personal_id).toBe('012345674');
    expect(toNewUserBody({ ...valid, idNumber: '' }, { departmentId: null })).not.toHaveProperty('personal_id');
  });

  it('sends the phone as plain digits, dropping a hyphen', () => {
    expect(toNewUserBody({ ...valid, phone: '054-3524993' }, { departmentId: null }).phone).toBe('0543524993');
    expect(toNewUserBody({ ...valid, phone: '03-7368839' }, { departmentId: null }).phone).toBe('037368839');
  });
});

describe('fieldOfServerError', () => {
  it('maps the API field names to the form fields', () => {
    expect(fieldOfServerError('personal_number')).toBe('personalNumber');
    expect(fieldOfServerError('full_name')).toBe('fullName');
    expect(fieldOfServerError('personal_id')).toBe('idNumber');
    expect(fieldOfServerError('phone')).toBe('phone');
    expect(fieldOfServerError('unit_id')).toBe('unitId');
    expect(fieldOfServerError('department_id')).toBe('departmentId');
    expect(fieldOfServerError('uuid')).toBeNull();
  });
});

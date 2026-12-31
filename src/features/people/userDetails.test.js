import { expect, it } from 'vitest';
import { savedDetails, userDetails } from './userDetails';
it('locks imported names and allows a missing phone to use the draft', () => {
  expect(userDetails({ first_name: ' ישראל ', surname: 'ישראלי', phone: null }, { firstName: 'אחר', surname: 'אחר', phone: '0541234567' })).toMatchObject({ firstName: 'ישראל', surname: 'ישראלי', fullName: 'ישראל ישראלי', firstNameLocked: true, surnameLocked: true, phone: '0541234567', phoneLocked: false });
});
it('preserves a compound surname and allows filling a missing first name', () => {
  expect(userDetails({ surname: 'בן ציון' }, { firstName: 'ישראל' })).toMatchObject({ firstNameLocked: false, surnameLocked: true, fullName: 'ישראל בן ציון' });
});
it('locks the ID number that Vatican gave, and opens it for typing when it gave none', () => {
  expect(userDetails({ personal_id: '034879304' }, { idNumber: '123456782' })).toMatchObject({ idNumber: '034879304', idNumberLocked: true });
  expect(userDetails({ personal_id: null, surname: 'כהן' }, { idNumber: '123456782' })).toMatchObject({ idNumber: '123456782', idNumberLocked: false, surnameLocked: true });
  expect(userDetails({ personal_id: undefined }, { idNumber: '' })).toMatchObject({ idNumber: '', idNumberLocked: false });
});
it('starts from the saved details of an inactive user', () => {
  expect(savedDetails({ name: 'דנה בן ציון', phone: '0541234567', rank_id: 7 })).toEqual({ firstName: 'דנה', surname: 'בן ציון', phone: '0541234567', rankId: 7 });
  expect(savedDetails({ name: null, phone: null, rank_id: null })).toEqual({ firstName: '', surname: '', phone: null, rankId: null });
  expect(savedDetails(null)).toEqual({});
});
it('locks a returned phone and allows manual entry when no person was found', () => {
  expect(userDetails({ phone: '0541234567' }, { phone: '0500000000' })).toMatchObject({ phone: '0541234567', phoneLocked: true });
  expect(userDetails(null, { firstName: 'ישראל', surname: 'ישראלי' })).toMatchObject({ firstNameLocked: false, surnameLocked: false, fullName: 'ישראל ישראלי' });
});

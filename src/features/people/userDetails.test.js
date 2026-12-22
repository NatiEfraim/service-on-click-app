import { expect, it, vi } from 'vitest';
import { DetailsSaveFailure, saveUserDetails, userDetails } from './userDetails';
it('locks imported names and allows a missing phone to use the draft', () => {
  expect(userDetails({ first_name: ' ישראל ', surname: 'ישראלי', phone: null }, { firstName: 'אחר', surname: 'אחר', phone: '0541234567' })).toMatchObject({ firstName: 'ישראל', surname: 'ישראלי', fullName: 'ישראל ישראלי', firstNameLocked: true, surnameLocked: true, phone: '0541234567', phoneLocked: false });
});
it('preserves a compound surname and allows filling a missing first name', () => {
  expect(userDetails({ surname: 'בן ציון' }, { firstName: 'ישראל' })).toMatchObject({ firstNameLocked: false, surnameLocked: true, fullName: 'ישראל בן ציון' });
});
it('locks a returned phone and allows manual entry when no person was found', () => {
  expect(userDetails({ phone: '0541234567' }, { phone: '0500000000' })).toMatchObject({ phone: '0541234567', phoneLocked: true });
  expect(userDetails(null, { firstName: 'ישראל', surname: 'ישראלי' })).toMatchObject({ firstNameLocked: false, surnameLocked: false, fullName: 'ישראל ישראלי' });
});
it('saves the phone / rank first, then the unit together with its department', async () => {
  const calls = [];
  const api = {
    setDetails: vi.fn(async () => { calls.push('details'); return { message: 'פרטי המשתמש עודכנו' }; }),
    setUnit: vi.fn(async () => { calls.push('unit'); return {}; }),
    setDepartment: vi.fn(),
  };
  await expect(saveUserDetails(api, 'u1', { body: { phone: '0541234567' }, unitId: 7, departmentId: null })).resolves.toEqual({ saved: ['details', 'unit'], messages: ['פרטי המשתמש עודכנו'] });
  expect(calls).toEqual(['details', 'unit']);
  expect(api.setUnit).toHaveBeenCalledWith('u1', 7, null);
  expect(api.setDepartment).not.toHaveBeenCalled();
});
it('sends the department alone when the unit stays', async () => {
  const api = { setDetails: vi.fn(), setUnit: vi.fn(), setDepartment: vi.fn(async () => ({ message: 'המחלקה עודכנה' })) };
  await expect(saveUserDetails(api, 'u1', { body: null, departmentId: 3 })).resolves.toEqual({ saved: ['department'], messages: ['המחלקה עודכנה'] });
  expect(api.setDepartment).toHaveBeenCalledWith('u1', 3);
  expect(api.setDetails).not.toHaveBeenCalled();
  expect(api.setUnit).not.toHaveBeenCalled();
});
it('says which step failed and what was saved before it', async () => {
  const cause = new Error('denied');
  const api = { setDetails: vi.fn(async () => ({})), setUnit: vi.fn(async () => { throw cause; }) };
  const failure = await saveUserDetails(api, 'u1', { body: { rank_id: 2 }, unitId: 7, departmentId: 4 }).catch((e) => e);
  expect(failure).toBeInstanceOf(DetailsSaveFailure);
  expect(failure).toMatchObject({ failed: 'unit', saved: ['details'], cause });
  expect(api.setUnit).toHaveBeenCalledWith('u1', 7, 4);
});

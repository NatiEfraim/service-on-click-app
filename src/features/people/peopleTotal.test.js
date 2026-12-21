import { describe, expect, it } from 'vitest';

import { personFromUser, totalText } from './people';

describe('totalText', () => {
  it('says how many there are in all, with a thousands separator, and nothing while it is not known', () => {
    expect(totalText(31, 'משתמש', 'משתמשים')).toBe('סה"כ 31 משתמשים');
    expect(totalText(1248, 'משתמש', 'משתמשים')).toBe('סה"כ 1,248 משתמשים');
    expect(totalText(1, 'משתמש', 'משתמשים')).toBe('סה"כ משתמש אחד');
    expect(totalText(0, 'משתמש', 'משתמשים')).toBe('סה"כ 0 משתמשים');
    expect([totalText(null, 'משתמש', 'משתמשים'), totalText(undefined, 'משתמש', 'משתמשים')]).toEqual(['', '']);
  });
});

describe('canManage (who may be changed is the server\'s word)', () => {
  const user = (patch) => ({ uuid: 'u1', name: 'דנה', roles: [], permissions: [], ...patch });

  it('is false only when the server says so', () => {
    expect(personFromUser(user({ can_manage: false })).canManage).toBe(false);
    expect(personFromUser(user({ can_manage: true })).canManage).toBe(true);
    expect(personFromUser(user()).canManage).toBe(true);
  });
});

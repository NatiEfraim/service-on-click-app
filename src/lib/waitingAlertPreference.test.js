import { describe, expect, it } from 'vitest';
import { readWaitingAlertPreference, saveWaitingAlertPreference } from './waitingAlertPreference';

describe('optional notification preferences', () => {
  it('never breaks page rendering when browser storage access is denied', () => {
    const target = { Notification: { permission: 'granted' }, get localStorage() { throw new Error('SecurityError'); } };
    expect(readWaitingAlertPreference(target)).toBe(false);
    expect(saveWaitingAlertPreference(target, true)).toBe(false);
  });

  it('does not notify without both opt-in and browser permission', () => {
    expect(readWaitingAlertPreference(undefined)).toBe(false);
    for (const permission of ['default', 'denied']) {
      expect(readWaitingAlertPreference({ Notification: { permission }, localStorage: { getItem: () => '1' } })).toBe(false);
    }
    expect(readWaitingAlertPreference({ Notification: { permission: 'granted' }, localStorage: { getItem: () => null } })).toBe(false);
  });

  it('persists enable and disable and tolerates full storage', () => {
    const values = new Map();
    const target = { Notification: { permission: 'granted' }, localStorage: { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) } };
    expect(saveWaitingAlertPreference(target, true)).toBe(true);
    expect(readWaitingAlertPreference(target)).toBe(true);
    expect(saveWaitingAlertPreference(target, false)).toBe(true);
    expect(readWaitingAlertPreference(target)).toBe(false);
    target.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
    expect(saveWaitingAlertPreference(target, true)).toBe(false);
  });
});

const STORE_KEY = 'soc:waiting-alerts';

export function readWaitingAlertPreference(target) {
  try {
    return target?.Notification?.permission === 'granted' && target.localStorage.getItem(STORE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveWaitingAlertPreference(target, enabled) {
  try {
    target.localStorage.setItem(STORE_KEY, enabled ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}

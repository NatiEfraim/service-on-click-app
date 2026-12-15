'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';

// Accessibility view: larger text, higher contrast, stronger focus rings, underlined links and no motion.
// Saved per user in localStorage and applied as <html data-a11y="on"> by this module only; the overrides live in
// tokens.css. LAST_KEY mirrors the last value so the inline script in app/layout.jsx can apply it before first paint.

const PREFIX = 'soc:a11y:';
export const LAST_KEY = 'soc:a11y:last';
export const storeKey = (userKey) => `${PREFIX}${userKey ?? 'anon'}`;

// One user key for every shell: the id, else the personal number.
export const accessibilityUserKey = (user) => user?.id ?? user?.personal_number ?? null;

// Runs in <head> before paint (no imports there, so it is a plain string).
export const EARLY_SCRIPT = `try{if(localStorage.getItem('${LAST_KEY}')==='1')document.documentElement.setAttribute('data-a11y','on')}catch(e){}`;

export function readAccessibilityMode(target, userKey) {
  try {
    return target.localStorage.getItem(storeKey(userKey)) === '1';
  } catch {
    return false;
  }
}

export function saveAccessibilityMode(target, userKey, on) {
  try {
    target.localStorage.setItem(storeKey(userKey), on ? '1' : '0');
    target.localStorage.setItem(LAST_KEY, on ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}

export function applyAccessibilityMode(root, on) {
  if (!root) return;
  if (on) root.setAttribute('data-a11y', 'on');
  else root.removeAttribute('data-a11y');
}

// On sign-out: back to the normal view, and the next sign-in does not inherit it before its own value loads.
export function resetAccessibilityMode() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LAST_KEY);
  } catch {
    // storage denied: nothing to forget
  }
  applyAccessibilityMode(document.documentElement, false);
}

function syncFor(userKey) {
  const on = readAccessibilityMode(window, userKey);
  applyAccessibilityMode(document.documentElement, on);
  try {
    window.localStorage.setItem(LAST_KEY, on ? '1' : '0');
  } catch {
    // storage denied
  }
}

const listeners = new Set();
const subscribe = (listener) => {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
};

// userKey null = the user is not known yet: keep whatever the early script applied.
export function useAccessibilityMode(userKey) {
  const known = userKey != null;
  const on = useSyncExternalStore(
    subscribe,
    () => (known ? readAccessibilityMode(window, userKey) : document.documentElement.getAttribute('data-a11y') === 'on'),
    () => false,
  );
  useEffect(() => {
    if (known) syncFor(userKey);
  }, [known, userKey, on]);
  const setOn = useCallback(
    (value) => {
      if (!known) return;
      saveAccessibilityMode(window, userKey, value);
      applyAccessibilityMode(document.documentElement, value);
      listeners.forEach((listener) => listener());
    },
    [known, userKey],
  );
  return { on, setOn };
}

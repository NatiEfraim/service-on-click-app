'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useSyncExternalStore } from 'react';

// Browser notifications about requests waiting for me: an opt-in kept in this browser (localStorage), plus the
// browser's own permission. While on, the top bar refreshes the waiting count every minute; a rise while the tab is
// in the background shows a notification that opens "ממתינות לי".

const STORE_KEY = 'soc:waiting-alerts';
export const WAITING_POLL_MS = 60_000;
const listeners = new Set();

const supported = () => typeof window !== 'undefined' && 'Notification' in window;
const read = () => supported() && window.localStorage.getItem(STORE_KEY) === '1' && Notification.permission === 'granted';
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const emit = () => listeners.forEach((listener) => listener());

export function useWaitingAlertsSetting() {
  const on = useSyncExternalStore(subscribe, read, () => false);
  const blocked = supported() && Notification.permission === 'denied';

  async function setOn(next) {
    if (!supported()) return;
    if (next && Notification.permission !== 'granted') {
      const answer = await Notification.requestPermission();
      if (answer !== 'granted') {
        emit();
        return;
      }
    }
    window.localStorage.setItem(STORE_KEY, next ? '1' : '0');
    emit();
  }

  return { on, setOn, blocked, supported: supported() };
}

export function useWaitingAlerts(waiting, enabled) {
  const router = useRouter();
  const { on } = useWaitingAlertsSetting();
  const last = useRef(null);

  useEffect(() => {
    if (!enabled || !on || waiting == null) {
      last.current = waiting ?? null;
      return;
    }
    const before = last.current;
    last.current = waiting;
    if (before === null || waiting <= before || !document.hidden) return;
    const added = waiting - before;
    const note = new Notification(added === 1 ? 'קריאה חדשה ממתינה לך' : `${added} קריאות חדשות ממתינות לך`, {
      body: `סך הכול ${waiting} קריאות ממתינות לטיפולך`,
      tag: 'soc-waiting',
      icon: '/srvonclick_favicon.ico',
    });
    note.onclick = () => {
      window.focus();
      router.push('/requests?view=mine');
      note.close();
    };
  }, [waiting, enabled, on, router]);

  return on;
}

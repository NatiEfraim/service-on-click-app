'use client';

import { useRouter } from 'next/navigation';
import { useSession } from '@/providers/SessionProvider';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { bookingsApi } from '@/lib/api/endpoints';
import { domainIconSrc } from '@/lib/labels';
import { readWaitingAlertPreference, saveWaitingAlertPreference } from './waitingAlertPreference';
import { deliverNotification } from './notificationDelivery';

export const WAITING_POLL_MS = 60_000;
const listeners = new Set();

const supported = () => typeof window !== 'undefined' && 'Notification' in window;
const read = () => readWaitingAlertPreference(typeof window === 'undefined' ? undefined : window);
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
    try {
      if (next && Notification.permission !== 'granted') {
        const answer = await Notification.requestPermission();
        if (answer !== 'granted') return;
      }
      saveWaitingAlertPreference(window, next);
    } catch {
    } finally {
      emit();
    }
  }

  return { on, setOn, blocked, supported: supported() };
}

const APP_ICON = '/srvonclick_favicon.ico';

function iconPng(src, size = 128) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      try {
        const context = canvas.getContext('2d');
        if (!context) { resolve(null); return; }
        context.drawImage(image, 0, 0, size, size);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function grownDomains(before, after, typeName) {
  return Object.entries(after ?? {})
    .map(([id, count]) => [Number(id), Number(count) - Number(before?.[id] ?? 0)])
    .filter(([, grew]) => grew > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => typeName(id));
}

function severalTitle(added, domains) {
  const named = domains.length > 3 ? `${domains.slice(0, 2).join(', ')} ועוד ${domains.length - 2}` : domains.join(', ');
  const head = `${added} קריאות חדשות ממתינות לך`;
  return named ? `${head}: ${named}` : head;
}

async function describe(added, waiting, domains, filtered) {
  // the list it opens follows the site's chosen units, while the count does not
  const all = filtered ? ' בכל היחידות' : '';
  const general = {
    title: added === 1 ? 'קריאה חדשה ממתינה לך' : severalTitle(added, domains),
    body: `סך הכול ${waiting} קריאות ממתינות לטיפולך${all} · לחיצה פותחת את הרשימה`,
    icon: APP_ICON,
    open: '/requests?view=mine',
  };
  if (added !== 1) return general;
  try {
    const page = await bookingsApi.list({ open_only: true, mine: true, sort: 'created_at', dir: 'desc', per_page: 1 });
    const booking = page?.data?.[0];
    if (!booking) return general;
    const domain = booking.booking_type_label ? ` · ${booking.booking_type_label}` : '';
    const src = domainIconSrc(booking.booking_type_id);
    return {
      title: `קריאה ${booking.serial_number}${domain}`,
      body: `קריאה חדשה ממתינה לך · סך הכול ${waiting} ממתינות${all} · לחיצה פותחת אותה`,
      icon: (src && (await iconPng(src))) || APP_ICON,
      open: `/requests?view=mine&booking=${booking.uuid}`,
    };
  } catch {
    return general;
  }
}

async function showAlert(added, waiting, domains, filtered, router, signal) {
  return deliverNotification(async () => {
    const { title, body, icon: shown, open } = await describe(added, waiting, domains, filtered);
    const icon = shown === APP_ICON ? (await iconPng('/icons/srvonclick-loading.svg', 192)) || APP_ICON : shown;
    return { title, body, icon, open };
  }, ({ title, body, icon, open }) => {
    const note = new Notification(title, {
      body,
      icon,
      dir: 'rtl',
      lang: 'he',
      tag: 'soc-waiting',
      renotify: true,
      requireInteraction: true,
    });
    note.onclick = () => {
      if (signal.aborted) return;
      window.focus();
      router.push(open);
      note.close();
    };
    return note;
  }, signal, read);
}

/**
 * overview: of all the person's units, whatever the site is narrowed to, so choosing units changes no count here and is
 * never news. filtered: the site is narrowed now, which the alert's text takes into account.
 */
export function useWaitingAlerts(overview, enabled, filtered = false) {
  const router = useRouter();
  const { me, typeName } = useSession();
  const { on } = useWaitingAlertsSetting();
  const last = useRef(null);
  const byTypeBefore = useRef(null);
  const previousScope = useRef(null);
  const scope = `${me.user.uuid}:${(me.permissions ?? []).join(',')}`;
  const waiting = overview?.awaiting_me?.count ?? null;
  const byType = overview?.by_type ?? null;

  useEffect(() => {
    if (previousScope.current !== scope) {
      previousScope.current = scope;
      last.current = waiting;
      byTypeBefore.current = byType;
      return;
    }
    if (!enabled || !on || waiting == null) {
      last.current = waiting ?? null;
      byTypeBefore.current = byType;
      return;
    }
    const before = last.current;
    const typesBefore = byTypeBefore.current;
    last.current = waiting;
    byTypeBefore.current = byType;
    if (before === null || waiting <= before || !document.hidden) return;
    const added = waiting - before;
    const controller = new AbortController();
    void showAlert(added, waiting, grownDomains(typesBefore, byType, typeName), filtered, router, controller.signal).catch(() => {});
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, enabled, on, router, scope]);

  return on;
}

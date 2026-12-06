'use client';

import { useRouter } from 'next/navigation';
import { useSession } from '@/providers/SessionProvider';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { bookingsApi } from '@/lib/api/endpoints';
import { domainIconSrc } from '@/lib/labels';

// Browser notifications about requests waiting for me: an opt-in kept in this browser (localStorage), plus the
// browser's own permission. While on, the top bar refreshes the waiting count every minute; a rise while the person
// is not on the site shows a notification that opens "ממתינות לי".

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

const APP_ICON = '/srvonclick_favicon.ico';

// Windows draws the notification, and Chrome does not take an SVG as its icon: the domain's SVG is drawn to a PNG first
function iconPng(src, size = 128) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      canvas.getContext('2d').drawImage(image, 0, 0, size, size);
      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

// one new request: its number and domain in the title and the domain's icon; several at once: the general wording
// The domains whose open requests grew between two overviews (by_type: booking type id -> count), most first
export function grownDomains(before, after, typeName) {
  return Object.entries(after ?? {})
    .map(([id, count]) => [Number(id), Number(count) - Number(before?.[id] ?? 0)])
    .filter(([, grew]) => grew > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => typeName(id));
}

// "3 קריאות חדשות ממתינות לך: א, ב ועוד 2"
export function severalTitle(added, domains) {
  const named = domains.length > 3 ? `${domains.slice(0, 2).join(', ')} ועוד ${domains.length - 2}` : domains.join(', ');
  const head = `${added} קריאות חדשות ממתינות לך`;
  return named ? `${head}: ${named}` : head;
}

async function describe(added, waiting, domains) {
  const general = {
    title: added === 1 ? 'קריאה חדשה ממתינה לך' : severalTitle(added, domains),
    body: `סך הכול ${waiting} קריאות ממתינות לטיפולך · לחיצה פותחת את הרשימה`,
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
      body: `קריאה חדשה ממתינה לך · סך הכול ${waiting} ממתינות · לחיצה פותחת אותה`,
      icon: (src && (await iconPng(src))) || APP_ICON,
      open: `/requests?view=mine&booking=${booking.uuid}`,
    };
  } catch {
    return general;
  }
}

async function showAlert(added, waiting, domains, router) {
  const { title, body, icon: shown, open } = await describe(added, waiting, domains);
  // the site logo, drawn as a PNG, instead of the small .ico
  const icon = shown === APP_ICON ? (await iconPng('/srvonclick-loading.svg', 192)) || APP_ICON : shown;
  const note = new Notification(title, {
    body,
    icon,
    dir: 'rtl',
    lang: 'he',
    tag: 'soc-waiting',
    // same tag = one entry in the notification centre, but each new one still pops up (without it Chrome swaps it silently)
    renotify: true,
    // stays on screen until clicked or closed, instead of fading after a few seconds
    requireInteraction: true,
  });
  note.onclick = () => {
    window.focus();
    router.push(open);
    note.close();
  };
}

// overview: the /overview answer ({ awaiting_me: { count }, by_type }), or null while it loads
export function useWaitingAlerts(overview, enabled) {
  const router = useRouter();
  const { typeName } = useSession();
  const { on } = useWaitingAlertsSetting();
  const last = useRef(null);
  const byTypeBefore = useRef(null);
  const waiting = overview?.awaiting_me?.count ?? null;
  const byType = overview?.by_type ?? null;

  useEffect(() => {
    if (!enabled || !on || waiting == null) {
      last.current = waiting ?? null;
      byTypeBefore.current = byType;
      return;
    }
    const before = last.current;
    const typesBefore = byTypeBefore.current;
    last.current = waiting;
    byTypeBefore.current = byType;
    // only when the site is out of sight: another tab, a minimised window, or a window fully covered by another one
    // (Chrome marks a covered window hidden). A site open on a second screen is in sight, so it stays quiet there.
    if (before === null || waiting <= before || !document.hidden) return;
    const added = waiting - before;
    void showAlert(added, waiting, grownDomains(typesBefore, byType, typeName), router);
    // typeName is read when a rise is seen; it is not a reason to run again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, enabled, on, router]);

  return on;
}

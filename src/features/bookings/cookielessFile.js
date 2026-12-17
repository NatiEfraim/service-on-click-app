'use client';
import { isTutorialMode } from '@/lib/tutorialMode';

import { useEffect, useState } from 'react';

const cache = new Map();

export function needsCookieless(url) {
  if (typeof window === 'undefined' || !url) return false;
  try {
    return new URL(url, window.location.href).hostname === window.location.hostname;
  } catch {
    return false;
  }
}

export function fetchCookieless(url) {
  // tutorial mode: dummy data only, nothing is fetched
  if (isTutorialMode()) return Promise.reject(new Error('tutorial'));
  if (!cache.has(url)) {
    const loading = fetch(url, { credentials: 'omit' })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.blob();
      })
      .then((blob) => URL.createObjectURL(blob));
    loading.catch(() => cache.delete(url));
    cache.set(url, loading);
  }
  return cache.get(url);
}

export function useCookielessFile(url) {
  const [state, setState] = useState({ src: null, failed: false });
  useEffect(() => {
    if (!url) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the file state when the url changes, before the async fetch
      setState({ src: null, failed: true });
      return undefined;
    }
    if (!needsCookieless(url)) {
      setState({ src: url, failed: false });
      return undefined;
    }
    let current = true;
    setState({ src: null, failed: false });
    fetchCookieless(url).then(
      (src) => current && setState({ src, failed: false }),
      () => current && setState({ src: url, failed: false }),
    );
    return () => {
      current = false;
    };
  }, [url]);
  return state;
}

'use client';

import { useEffect, useRef } from 'react';

/**
 * Listens to keydown on the document while `enabled`. The handler gets the event and decides (with the guards in
 * hotkeys.js) whether the key is its own; it returns true when it handled the key, which then prevents the default.
 */
export function useHotkeys(handler, enabled = true) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event) => {
      if (ref.current(event) === true) event.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [enabled]);
}

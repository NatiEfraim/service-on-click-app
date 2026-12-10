'use client';

import { useEffect, useId, useRef } from 'react';

const stack = [];

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

// How the person last interacted: a mouse click that closes an overlay should not leave a focus ring on the row it
// returns focus to (the browser draws one for programmatic focus); after the keyboard the ring stays, as it should.
let lastInputPointer = false;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => { lastInputPointer = true; }, true);
  window.addEventListener('keydown', () => { lastInputPointer = false; }, true);
}

function restoreFocus(element) {
  if (lastInputPointer) {
    element.setAttribute('data-quiet-focus', '');
    const clear = () => {
      element.removeAttribute('data-quiet-focus');
      element.removeEventListener('blur', clear);
      window.removeEventListener('keydown', clear, true);
    };
    element.addEventListener('blur', clear);
    window.addEventListener('keydown', clear, { capture: true, once: true });
  }
  element.focus({ preventScroll: true });
}

export function useOverlay(containerRef, { onEscape, initialFocus } = {}) {
  const id = useId();
  const escapeRef = useRef(onEscape);
  useEffect(() => {
    escapeRef.current = onEscape;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const previouslyFocused = document.activeElement;
    stack.push(id);

    const frame = requestAnimationFrame(() => {
      const target = initialFocus?.current ?? container.querySelector('textarea, input:not([type=checkbox]):not([type=radio]), select') ?? container.querySelector(FOCUSABLE) ?? container;
      if (target === container && !container.hasAttribute('tabindex')) container.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });

    const onKeyDown = (event) => {
      if (stack[stack.length - 1] !== id) return;

      if (event.key === 'Escape') {
        if (escapeRef.current) {
          event.stopPropagation();
          event.preventDefault();
          escapeRef.current();
        }
        return;
      }

      if (event.key === 'Tab') {
        const items = Array.from(container.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (!items.length) {
          event.preventDefault();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !container.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !container.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown, true);
      const index = stack.lastIndexOf(id);
      if (index >= 0) stack.splice(index, 1);
      if (previouslyFocused && document.contains(previouslyFocused)) restoreFocus(previouslyFocused);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mounts once per open
  }, [id]);
}

/** True while any dialog, drawer or other trapped overlay is open (keyboard shortcuts stay off then). */
export const hasOpenOverlay = () => stack.length > 0;

'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useIsClient } from './useIsClient';

const SHOW_DELAY_MS = 300;
const GRACE_MS = 400;
const GAP = 8;
const EDGE = 8;

function hintedFrom(target) {
  const el = target?.closest?.('[data-tip]');
  return el && el.getAttribute('data-tip') ? el : null;
}

// Pure placement: centred above the anchor's box (the tip never covers its own control), below only when there is no
// room above; clamped to the window. a, t: {top,bottom,left,width|height} rects; view: window width.
export function placeTip(a, t, viewWidth, viewHeight = Infinity) {
  const roomAbove = a.top - GAP - EDGE;
  const roomBelow = viewHeight - EDGE - a.bottom - GAP;
  // above if it fits; else below if it fits; else whichever side has more room
  const above = t.height <= roomAbove || (t.height > roomBelow && roomAbove >= roomBelow);
  const top = above ? a.top - GAP - t.height : a.bottom + GAP;
  const centre = a.left + a.width / 2;
  const left = Math.max(Math.min(centre - t.width / 2, viewWidth - EDGE - t.width), EDGE);
  const arrow = Math.min(Math.max(centre - left, 10), Math.max(t.width - 10, 10));
  return { top, left, above, arrow };
}

function place(anchor, tip) {
  return placeTip(anchor.getBoundingClientRect(), tip.getBoundingClientRect(), window.innerWidth, window.innerHeight);
}

export function TooltipHost() {
  const isClient = useIsClient();
  const id = useId();
  const [hint, setHint] = useState(null);
  const [placed, setSpot] = useState(null);
  const seq = useRef(0);
  const tipRef = useRef(null);
  const timer = useRef(0);
  const lastHidden = useRef(0);

  useEffect(() => {
    const show = (anchor, keyboard) => {
      window.clearTimeout(timer.current);
      const recently = performance.now() - lastHidden.current < GRACE_MS;
      const open = () => setHint({ seq: (seq.current += 1), anchor, text: anchor.getAttribute('data-tip'), keyboard });
      if (recently || keyboard) open();
      else timer.current = window.setTimeout(open, SHOW_DELAY_MS);
    };
    const hide = () => {
      window.clearTimeout(timer.current);
      setHint((current) => {
        if (current) lastHidden.current = performance.now();
        return null;
      });
    };

    const onOver = (event) => {
      if (event.pointerType === 'touch') return;
      const anchor = hintedFrom(event.target);
      if (!anchor || anchor === hintedFrom(event.relatedTarget)) return;
      show(anchor, false);
    };
    const onOut = (event) => {
      const anchor = hintedFrom(event.target);
      if (anchor && !anchor.contains(event.relatedTarget)) hide();
    };
    const onFocus = (event) => {
      const anchor = hintedFrom(event.target);
      if (anchor && anchor.matches(':focus-visible')) show(anchor, true);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') hide();
    };

    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', hide);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.clearTimeout(timer.current);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, []);

  useLayoutEffect(() => {
    if (!hint || !tipRef.current) {
      setSpot(null);
      return undefined;
    }
    if (!hint.anchor.isConnected) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- drop a hint whose anchor left the DOM (DOM check, so it runs after commit)
      setHint(null);
      return undefined;
    }
    // placed once, before paint, against the control's box: the tip stays put while the pointer moves over it
    setSpot({ ...place(hint.anchor, tipRef.current), hint });
    const anchor = hint.anchor;
    const before = anchor.getAttribute('aria-describedby');
    if (!anchor.hasAttribute('aria-label') || anchor.getAttribute('aria-label') !== hint.text) {
      anchor.setAttribute('aria-describedby', [before, id].filter(Boolean).join(' '));
    }
    return () => {
      if (before === null) anchor.removeAttribute('aria-describedby');
      else anchor.setAttribute('aria-describedby', before);
    };
  }, [hint, id]);

  // a spot belongs to the hint it was measured for: a new hint (anchor B inside the grace window) starts hidden at 0,0
  const spot = placed?.hint === hint ? placed : null;
  if (!isClient || !hint) return null;
  return createPortal(
    <div
      key={hint.seq}
      ref={tipRef}
      id={id}
      role="tooltip"
      className={`tip${spot ? (spot.above ? ' above' : ' below') : ''}`}
      style={spot ? { top: spot.top, left: spot.left, '--arrow': `${spot.arrow}px` } : { top: 0, left: 0, visibility: 'hidden' }}
    >
      {hint.text}
    </div>,
    document.body,
  );
}

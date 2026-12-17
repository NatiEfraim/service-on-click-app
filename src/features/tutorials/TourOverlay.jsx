'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { prefersReducedMotion } from '@/lib/motion';
import { Button } from '@/components/ui/Button';
import { useIsClient } from '@/components/ui/useIsClient';
import { FOCUSABLE } from '@/components/ui/overlay';
import { PAD, placeBubble } from './placeBubble';
import { openerOf, tourAction } from './reconcile';
import { interactive, useTourInput } from './useTourInput';
import { advance, targetSelector } from './tutorials';

const TICK_MS = 120;
const NATIVE = 'button, a[href], input, select, textarea, [tabindex]';
const MISSING_MS = 4000; // "not found" for a step's control that does not show up
const BANNER_H = 64; // the demo banner at the bottom, with its margin
const LOST_MS = 3000; // a step inside something an earlier click opened: after this, back to that click

function sameBox(a, b) {
  return a === b || (a && b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height && a.radius === b.radius);
}

/** Fully on screen already: then the page is not scrolled at all. */
function inView(target) {
  const rect = target.getBoundingClientRect();
  return rect.top >= 0 && rect.left >= 0 && rect.bottom <= window.innerHeight && rect.right <= window.innerWidth;
}

/** The target's box and its corner radius, so the spotlight hugs its real shape (no square corners poking out). */
function measure(target) {
  const rect = target?.getBoundingClientRect();
  if (!rect || rect.width + rect.height === 0) return null;
  const radius = parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0;
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height, bottom: rect.bottom, right: rect.right, radius };
}

/**
 * The spotlight and speech bubble over the real page. The page is dimmed and inert (useTourInput); on a click step or
 * a typing step the spotlit control works as usual (a press moves a click step on, once), on any other step it is
 * covered too. One overlay serves the whole tutorial, so the dim stays put and the spotlight glides between steps.
 */
function TourOverlayInner({ tutorial, steps, index, onIndex, onExit, demo, leaving = false, preparing = false }) {
  const step = steps[index];
  const selector = targetSelector(step.target);
  const [seen, setSeen] = useState({ index, box: null, missing: false }); // what the current step found on the page
  const box = seen.index === index ? seen.box : null;
  const missing = seen.index === index && seen.missing;
  const [bubbleSize, setBubbleSize] = useState({ w: 320, h: 140 });
  const [still] = useState(prefersReducedMotion);
  const tourRef = useRef(null);
  const bubbleRef = useRef(null);
  const stepRef = useRef({ steps, index });
  const moved = useRef(-1); // the step index that already moved the tour on (a double click must not skip the next one)
  const opened = useRef(false); // this step's control was pressed: ensure must not close what the press opens

  const go = (event) => {
    const { steps: all, index: at } = stepRef.current;
    if (moved.current === at) return;
    const next = advance(all, at, event);
    if (next === at) return;
    moved.current = at;
    if (next === 'done') onExit(true);
    else onIndex(next);
  };
  const goRef = useRef(go);
  useLayoutEffect(() => {
    stepRef.current = { steps, index };
    goRef.current = go;
  });

  // follow the target while the page loads, animates and scrolls; ready it once it appears
  useEffect(() => {
    opened.current = false;
    let readied = null;
    let restore = null;
    let wasDone = step.until ? Boolean(step.until()) : null; // moves on only when the user makes it true
    const started = performance.now();
    const tick = () => {
      if (step.until) {
        const done = Boolean(step.until());
        if (done && wasDone === false) {
          goRef.current({ type: 'next' });
          return;
        }
        wasDone = done;
      }
      const target = selector ? document.querySelector(selector) : null;
      if (selector && !target && step.ensure && !opened.current) tourAction(step.ensure);
      if (target && target !== readied) {
        restore?.(); // the previous element (re-rendered away) gets its own tabindex / role back
        restore = null;
        readied = target;
        if (!inView(target)) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        if (step.click && !target.matches(NATIVE)) {
          const oldTab = target.getAttribute('tabindex');
          const oldRole = target.getAttribute('role');
          target.setAttribute('tabindex', '0');
          target.setAttribute('role', 'button');
          restore = () => {
            if (oldTab === null) target.removeAttribute('tabindex');
            else target.setAttribute('tabindex', oldTab);
            if (oldRole === null) target.removeAttribute('role');
            else target.setAttribute('role', oldRole);
          };
        }
        if (interactive(step)) (target.matches(FOCUSABLE) ? target : (target.querySelector(FOCUSABLE) ?? target)).focus?.({ preventScroll: true });
        else bubbleRef.current?.querySelector('button')?.focus({ preventScroll: true });
      }
      const next = measure(target);
      const waited = performance.now() - started;
      // what this step works in is gone (a dialog closed, a summary left): back to the step that opens it
      if (!next && step.after && waited > LOST_MS) {
        const { steps: all, index: at } = stepRef.current;
        const opener = openerOf(all, at);
        if (opener !== at && moved.current !== at) {
          moved.current = at;
          onIndex(opener);
          return;
        }
      }
      const lost = Boolean(selector) && !next && waited > MISSING_MS;
      setSeen((previous) => (previous.index === index && sameBox(previous.box, next) && previous.missing === lost ? previous : { index, box: next, missing: lost }));
    };
    tick();
    const timer = window.setInterval(tick, TICK_MS);
    return () => {
      window.clearInterval(timer);
      restore?.();
    };
  }, [selector, step, index, onIndex]);

  const pressed = useCallback(() => {
    // let the real control's handler finish before changing steps
    const at = stepRef.current.index;
    opened.current = true;
    window.setTimeout(() => {
      if (stepRef.current.index === at) goRef.current({ type: 'click', target: stepRef.current.steps[at].target });
    }, 0);
  }, []);
  useTourInput({ tourRef, selector, step, ready: !leaving, onExit, onClick: pressed });

  // the bubble's real size (its text changes: "טוען…", the step's text, "not found"), so it is never cut off
  useLayoutEffect(() => {
    const el = bubbleRef.current;
    if (!el) return undefined;
    const read = () => setBubbleSize((previous) => (previous.w === el.offsetWidth && previous.h === el.offsetHeight ? previous : { w: el.offsetWidth, h: el.offsetHeight }));
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const view = { w: window.innerWidth, h: window.innerHeight };
  const hole = box ? { top: Math.max(0, box.top - PAD), left: Math.max(0, box.left - PAD), right: Math.min(view.w, box.right + PAD), bottom: Math.min(view.h, box.bottom + PAD) } : null;
  const spot = hole ? { top: hole.top, left: hole.left, width: hole.right - hole.left, height: hole.bottom - hole.top, borderRadius: box.radius ? box.radius + PAD : 10 } : null;
  const bubbleAt = placeBubble(box, bubbleSize, { w: view.w, h: view.h - (demo ? BANNER_H : 0) }); // never under the banner

  return (
    <div ref={tourRef} className={`tour${still ? ' still' : ''}${leaving ? ' leaving' : ''}${preparing ? ' preparing' : ''}`}>
      {/* entering: the page is veiled until the dummy answers replace the real ones */}
      <div className="tour-veil" />
      {/* the dim is the spotlight's own shadow, so it follows the target's rounded corners; the four panels only take clicks */}
      {spot ? (
        <>
          <div className="tour-catch" style={{ top: 0, left: 0, right: 0, height: hole.top }} />
          <div className="tour-catch" style={{ top: hole.bottom, left: 0, right: 0, bottom: 0 }} />
          <div className="tour-catch" style={{ top: hole.top, left: 0, width: hole.left, height: spot.height }} />
          <div className="tour-catch" style={{ top: hole.top, left: hole.right, right: 0, height: spot.height }} />
          {interactive(step) ? null : <div className="tour-catch" style={spot} />}
        </>
      ) : (
        <div className="tour-catch" style={{ inset: 0 }} />
      )}
      <div className={`tour-spot${spot ? '' : ' none'}`} style={spot ?? { top: view.h / 2, left: view.w / 2, width: 0, height: 0 }} />
      {demo ? (
        <div className="tour-banner" role="status">
          <b>מצב הדרכה</b>
          <span>נתוני דמה, שום דבר לא נשמר</span>
          <Button size="sm" onClick={() => onExit(false)}>
            יציאה מההדרכה
          </Button>
        </div>
      ) : null}
      <div ref={bubbleRef} className="tour-bubble" style={bubbleAt} role="dialog" aria-label={`מדריך: ${tutorial.title}`}>
        <p key={index} className="tour-text">
          {selector && !box ? (missing ? 'הרכיב לא מופיע כרגע במסך. אפשר להמשיך או לצאת.' : 'טוען…') : step.text}
        </p>
        <footer>
          <span className="tour-mute">
            <bdi>
              {index + 1} / {steps.length}
            </bdi>
          </span>
          <span className="tour-grow" />
          <Button size="sm" variant="ghost" onClick={() => onExit(false)}>
            דלג
          </Button>
          {index > 0 ? (
            <Button size="sm" onClick={() => go({ type: 'back' })}>
              הקודם
            </Button>
          ) : null}
          {step.click && !missing ? null : (
            <Button size="sm" variant="primary" onClick={() => go({ type: step.click ? 'skip' : 'next' })}>
              {index + 1 === steps.length ? 'סיום' : 'הבא'}
            </Button>
          )}
        </footer>
      </div>
    </div>
  );
}

export function TourOverlay(props) {
  const isClient = useIsClient();
  if (!isClient) return null;
  return createPortal(<TourOverlayInner {...props} />, document.body);
}

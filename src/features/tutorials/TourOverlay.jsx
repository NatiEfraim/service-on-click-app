'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { prefersReducedMotion } from '@/lib/motion';
import { Button } from '@/components/ui/Button';
import { useIsClient } from '@/components/ui/useIsClient';
import { targetSelector, advance } from './tutorials';
import { useTourInput } from './useTourInput';
import { useTourStage } from './useTourStage';

const LOADING = 'טוען…';
const MISSING = 'הרכיב לא מופיע כרגע במסך. אפשר להמשיך או לצאת.';

/** The bubble's text; a new one fades in over the old one, which takes no room, so the bubble has one size to glide to. */
function TourText({ id, text, textRef }) {
  const [now, setNow] = useState({ id, text, old: null });
  if (now.id !== id || now.text !== text) setNow({ id, text, old: now.text ? { id: now.id, text: now.text } : null });
  return (
    <>
      {now.old ? (
        <p key={`old-${now.old.id}-${id}`} className="tour-text out" aria-hidden="true">
          {now.old.text}
        </p>
      ) : null}
      <p key={id} ref={textRef} className="tour-text">
        {text}
      </p>
    </>
  );
}

/**
 * The spotlight and speech bubble over the real page. The page is dimmed and inert (useTourInput); on a click step or
 * a typing step the spotlit control works as usual (a press moves a click step on, once), on any other step it is
 * covered too. One overlay serves the whole tutorial, so the dim stays put; useTourStage finds each step's target and
 * glides the spotlight and the bubble to it. The bubble keeps the text it shows until then.
 * leaving: the tour is ending and takes no more input; fading: it fades out (once the real data is back).
 */
function TourOverlayInner({ tutorial, steps, index, onIndex, onExit, demo, leaving = false, fading = false, preparing = false }) {
  const step = steps[index];
  const selector = targetSelector(step.target);
  const [shown, setShown] = useState({ index: null, mode: 'wait' }); // what the bubble says: a step's text, "loading" or "not found"
  const missing = shown.index === index && shown.mode === 'missing';
  const [still] = useState(prefersReducedMotion);
  const tourRef = useRef(null);
  const catchRef = useRef(null);
  const spotRef = useRef(null);
  const bubbleRef = useRef(null);
  const copyRef = useRef(null);
  const textRef = useRef(null);
  const stepRef = useRef({ steps, index });
  const moved = useRef(-1); // the step index that already moved the tour on (a double click must not skip the next one)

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

  const nodes = useCallback(() => ({ tour: tourRef.current, catcher: catchRef.current, spot: spotRef.current, bubble: bubbleRef.current, copy: copyRef.current, text: textRef.current }), []);
  // what this step works in is gone (a dialog closed, a summary left): back to the step that opens it
  const onLost = (opener) => {
    if (moved.current === index) return;
    moved.current = index;
    onIndex(opener);
  };
  useTourStage({ steps, index, demo, preparing, leaving, shown, setShown, nodes, onLost, onUntil: () => go({ type: 'next' }) });

  const pressed = useCallback(() => {
    // let the real control's handler finish before changing steps
    const at = stepRef.current.index;
    window.setTimeout(() => {
      if (stepRef.current.index === at) goRef.current({ type: 'click', target: stepRef.current.steps[at].target });
    }, 0);
  }, []);
  useTourInput({ tourRef, selector, step, ready: !leaving, onExit, onClick: pressed });

  const text = shown.mode === 'step' ? (steps[shown.index]?.text ?? '') : shown.mode === 'loading' ? LOADING : shown.mode === 'missing' ? MISSING : '';
  const forward = !step.click || missing;

  return (
    <div ref={tourRef} className={`tour${still ? ' still' : ''}${fading ? ' leaving' : ''}${preparing ? ' preparing' : ''}${leaving && demo ? ' closing' : ''}`}>
      {/* entering and leaving: the page is veiled while the dummy answers replace the real ones, or the other way round */}
      <div className="tour-veil" />
      {/* takes every click on the page, with a hole over a control the step works with */}
      <div ref={catchRef} className="tour-catch" />
      {/* the dim is the spotlight's own shadow, so it follows the target's rounded corners */}
      <div ref={spotRef} className="tour-spot none" />
      {demo ? (
        <div className="tour-banner" role="status">
          <b>מצב הדרכה</b>
          <span>נתוני דמה, שום דבר לא נשמר</span>
          <Button size="sm" onClick={() => onExit(false)}>
            יציאה מההדרכה
          </Button>
        </div>
      ) : null}
      <div ref={bubbleRef} className="tour-bubble off" role="dialog" aria-label={`מדריך: ${tutorial.title}`}>
        <div ref={copyRef} className="tour-copy">
          <TourText id={`${shown.index}-${shown.mode}`} text={text} textRef={textRef} />
        </div>
        <footer>
          <span className="tour-mute">
            <bdi>
              {index + 1} / {steps.length}
            </bdi>
          </span>
          <Button size="sm" variant="ghost" onClick={() => onExit(false)}>
            דלג
          </Button>
          <span className="tour-grow" />
          {/* a button that does not apply to this step keeps its place, so the others never move under the pointer */}
          <Button size="sm" className={index > 0 ? '' : 'tour-off'} disabled={index === 0} onClick={() => go({ type: 'back' })}>
            הקודם
          </Button>
          <Button size="sm" variant="primary" data-tour-main="" className={forward ? '' : 'tour-off'} disabled={!forward} onClick={() => go({ type: step.click ? 'skip' : 'next' })}>
            {index + 1 === steps.length ? 'סיום' : 'הבא'}
          </Button>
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

'use client';
import { useLayoutEffect, useRef } from 'react';
import { EASE_IN, EASE_OUT, prefersReducedMotion } from '@/lib/motion';

/**
 * Text that cross-fades when it changes, its box easing to the new width. With `reserve` (every text it can show), the box
 * keeps the widest one's width and the text sits centred in it, so nothing beside it moves when the text changes.
 */
export function AnimatedText({ children, reserve }) {
  const box = useRef(null), label = useRef(null), widest = useRef(null), previous = useRef(null);
  useLayoutEffect(() => {
    const outer = box.current, current = label.current;
    const text = current.textContent, old = previous.current;
    outer.style.width = (widest.current ?? current).getBoundingClientRect().width + 'px';
    previous.current = text;
    if (old === null || old === text || prefersReducedMotion()) return;
    const ghost = document.createElement('span');
    ghost.className = 'animated-text-old'; ghost.textContent = old;
    ghost.setAttribute('aria-hidden', 'true'); outer.appendChild(ghost);
    const exit = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: EASE_IN, fill: 'forwards' });
    const enter = current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 80, easing: EASE_OUT, fill: 'backwards' });
    exit.onfinish = () => ghost.remove();
    return () => { exit.cancel(); enter.cancel(); ghost.remove(); };
  }, [children, reserve]);
  return (
    <span ref={box} className={`animated-text${reserve ? ' reserved' : ''}`}>
      <span ref={label} className="animated-text-current">{children}</span>
      {reserve ? (
        <span ref={widest} className="animated-text-reserve" aria-hidden="true">
          {reserve.map((text) => <span key={text}>{text}</span>)}
        </span>
      ) : null}
    </span>
  );
}

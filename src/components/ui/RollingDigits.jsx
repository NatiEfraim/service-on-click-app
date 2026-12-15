'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { EASE_IN, EASE_OUT, prefersReducedMotion } from '@/lib/motion';

function RollingChar({ char, direction }) {
  const slot = useRef(null);
  const current = useRef(null);
  const previous = useRef(char);

  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = char;
    if (old === char || prefersReducedMotion()) return undefined;
    const ghost = document.createElement('span');
    ghost.className = 'rd-old';
    ghost.textContent = old;
    ghost.setAttribute('aria-hidden', 'true');
    slot.current.appendChild(ghost);
    const shift = direction >= 0 ? 1 : -1;
    const exit = ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${-70 * shift}%)` }], { duration: 200, easing: EASE_IN, fill: 'forwards' });
    const enter = current.current.animate([{ opacity: 0, transform: `translateY(${70 * shift}%)` }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 40, easing: EASE_OUT, fill: 'backwards' });
    exit.onfinish = () => ghost.remove();
    return () => {
      exit.cancel();
      enter.cancel();
      ghost.remove();
    };
  }, [char]); // eslint-disable-line react-hooks/exhaustive-deps -- the direction is read when the digit changes

  return (
    <span ref={slot} className="rd-slot">
      <span ref={current} className="rd-char">
        {char}
      </span>
    </span>
  );
}

export function RollingDigits({ value, className = '', ...rest }) {
  const text = String(value);
  const [previous, setPrevious] = useState(text);
  const [direction, setDirection] = useState(1);
  if (previous !== text) {
    setDirection(text.localeCompare(previous, undefined, { numeric: true }) >= 0 ? 1 : -1);
    setPrevious(text);
  }
  return (
    <span className={`rd${className ? ` ${className}` : ''}`} aria-label={text} {...rest}>
      {[...text].map((char, index) => (/\d/.test(char) ? <RollingChar key={index} char={char} direction={direction} /> : <span key={index} className="rd-sep" aria-hidden="true">{char}</span>))}
    </span>
  );
}

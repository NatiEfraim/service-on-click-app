'use client';

import { useLayoutEffect, useRef } from 'react';
import s from './support.module.css';

// Clicky in the chat header: only the head shows in the tile. A click plays the "peek" hello: he peeks out sideways
// and winks, ducks back, then pops all the way out on his rocket with his whole body and waves with his arm out to
// the side. Distances are for the 43px tile (the 120px prototype scaled by 43/120).

const INK = '#51405e';
const BODY = '#e7daef';
const FACE = '#fff9e9';
const GOLD = '#dfbb79';
const CHEEK = '#e6b1a1';

const OUT = 'cubic-bezier(.23,1,.32,1)';
const SPRING = 'cubic-bezier(.34,1.56,.64,1)';
const FLOW = 'cubic-bezier(.45,0,.55,1)';
const IN = 'cubic-bezier(.55,0,.8,.2)';
const DURATION = 4200;
const ARM_UP = -78; // the shoulder lifts the arm out to the right side, away from the face
const FORE_UP = -50; // the elbow points the hand up

const rot = (points) => points.map(([offset, deg, easing]) => ({ offset, transform: `rotate(${deg}deg)`, ...(easing ? { easing } : {}) }));
// n swings around `base` between two offsets
function swings(start, end, n, base, amp) {
  return Array.from({ length: n + 1 }, (_, i) => [start + ((end - start) * i) / n, base + (i === 0 || i === n ? 0 : i % 2 ? amp : -amp), FLOW]);
}

const PEEK_HELLO = {
  fig: [
    { offset: 0, transform: 'translate(0,0) rotate(0)' },
    { offset: 0.1, transform: 'translate(4px,-16px) rotate(14deg)', easing: OUT },
    { offset: 0.24, transform: 'translate(4px,-16px) rotate(14deg)', easing: FLOW },
    { offset: 0.3, transform: 'translate(4px,-14px) rotate(10deg)', easing: IN },
    { offset: 0.36, transform: 'translate(0,2px) rotate(0) scale(1.05,.93)', easing: OUT },
    { offset: 0.44, transform: 'translate(0,-46px) rotate(0) scale(.96,1.05)', easing: SPRING },
    { offset: 0.5, transform: 'translate(0,-42px) scale(1,1)', easing: FLOW },
    { offset: 0.84, transform: 'translate(0,-42px)', easing: IN },
    { offset: 0.93, transform: 'translate(0,2px) scale(1.06,.93)', easing: OUT },
    { offset: 1, transform: 'translate(0,0)' },
  ],
  head: rot([[0, 0], [0.1, -10, OUT], [0.16, 6, FLOW], [0.22, -8, FLOW], [0.3, 0], [1, 0]]),
  eyeR: [
    { offset: 0, transform: 'scaleY(1)' },
    { offset: 0.13, transform: 'scaleY(1)' },
    { offset: 0.16, transform: 'scaleY(.12)' },
    { offset: 0.23, transform: 'scaleY(.12)' },
    { offset: 0.26, transform: 'scaleY(1)' },
    { offset: 1, transform: 'scaleY(1)' },
  ],
  arm: rot([[0, 0], [0.46, 0, SPRING], [0.54, ARM_UP, FLOW], [0.82, ARM_UP, OUT], [0.92, 0], [1, 0]]),
  fore: rot([[0, 0], [0.48, 0, FLOW], ...swings(0.54, 0.82, 6, FORE_UP, 22), [0.92, 0], [1, 0]]),
  hand: rot([[0, 0], ...swings(0.54, 0.82, 6, 0, 12), [1, 0]]),
  flame: [
    { offset: 0, transform: 'scale(1,.3)', opacity: 0.4 },
    { offset: 0.42, transform: 'scale(1,.3)', opacity: 0.4 },
    { offset: 0.48, transform: 'scale(1.1,1.35)', opacity: 1, easing: OUT },
    { offset: 0.7, transform: 'scale(1,.9)', opacity: 1 },
    { offset: 0.88, transform: 'scale(1,1.3)', opacity: 1 },
    { offset: 1, transform: 'scale(1,.3)', opacity: 0.4 },
  ],
};

const limb = (d) => (
  <>
    <path d={d} stroke={INK} strokeWidth="8" strokeLinecap="round" />
    <path d={d} stroke={BODY} strokeWidth="4" strokeLinecap="round" />
  </>
);
const origin = (x, y) => ({ transformBox: 'view-box', transformOrigin: `${x}px ${y}px` });

export function ClickyGreeting() {
  const root = useRef(null);
  const animations = useRef([]);
  useLayoutEffect(() => () => animations.current.forEach((animation) => animation.cancel()), []);

  function greet() {
    // a click mid-greeting lets it finish instead of snapping back
    if (animations.current.some((animation) => animation.playState === 'running')) return;
    animations.current.forEach((animation) => animation.cancel());
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    animations.current = Object.entries(PEEK_HELLO)
      .map(([part, frames]) => [root.current.querySelector(`[data-part="${part}"]`), frames])
      .filter(([element]) => element)
      .map(([element, frames]) => element.animate(frames, { duration: DURATION, easing: 'linear' }));
  }

  return (
    <button ref={root} type="button" className={s.greetingAvatar} onClick={greet} aria-label="קליקי אומר שלום">
      <span className={s.clickyWindow}>
        <span data-part="fig" className={s.clickyFig}>
          <svg viewBox="0 0 100 150" fill="none" aria-hidden="true">
            <g data-part="flame" style={origin(50, 116)}>
              <path d="M40 116 Q50 146 60 116 Z" fill="#f3c27a" />
              <path d="M45 116 Q50 134 55 116 Z" fill="#fff1cf" />
            </g>
            <g style={origin(30, 88)}>
              {limb('M30 88 L20 100')}
              <circle cx="18" cy="103" r="5.5" fill={BODY} stroke={INK} strokeWidth="2.2" />
            </g>
            <path d="M30 78 H70 Q74 78 72 84 L64 112 Q62 118 56 118 H44 Q38 118 36 112 L28 84 Q26 78 30 78 Z" fill={BODY} stroke={INK} strokeWidth="2.4" />
            <circle cx="50" cy="96" r="7" fill={FACE} stroke={INK} strokeWidth="1.8" />
            <path d="M47 96 l2 2 4-4" stroke="#7aa07f" strokeWidth="2" strokeLinecap="round" />
            <g data-part="head" style={origin(50, 76)}>
              <path d="M50 22V13" stroke={INK} strokeWidth="3" />
              <circle cx="50" cy="10" r="4.5" fill={GOLD} stroke={INK} strokeWidth="2" />
              <rect x="16" y="22" width="68" height="54" rx="23" fill={BODY} stroke={INK} strokeWidth="2.6" />
              <rect x="24" y="31" width="52" height="35" rx="14" fill={FACE} />
              <g className={s.clickyEyes}>
                <ellipse cx="39" cy="46" rx="4.2" ry="6" fill={INK} />
                <ellipse data-part="eyeR" style={origin(61, 46)} cx="61" cy="46" rx="4.2" ry="6" fill={INK} />
              </g>
              <path d="M43 56 q7 6 14 0" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="31" cy="55" r="4.5" fill={CHEEK} />
              <circle cx="69" cy="55" r="4.5" fill={CHEEK} />
              <path d="M10 42v14M90 42v14" stroke={INK} strokeWidth="4" strokeLinecap="round" />
            </g>
            {/* drawn after the head, so the raised arm is never hidden behind it */}
            <g data-part="arm" style={origin(70, 88)}>
              {limb('M70 88 L84 96')}
              <g data-part="fore" style={origin(84, 96)}>
                {limb('M84 96 L88 108')}
                <g data-part="hand" style={origin(88, 110)}>
                  <rect x="82.2" y="115" width="4.2" height="8" rx="2.1" fill={BODY} stroke={INK} strokeWidth="1.8" />
                  <rect x="86" y="116" width="4.2" height="9" rx="2.1" fill={BODY} stroke={INK} strokeWidth="1.8" />
                  <rect x="89.8" y="115" width="4.2" height="8" rx="2.1" fill={BODY} stroke={INK} strokeWidth="1.8" />
                  <rect x="81.5" y="107" width="13" height="11" rx="5.5" fill={BODY} stroke={INK} strokeWidth="2.2" />
                </g>
              </g>
            </g>
          </svg>
        </span>
      </span>
    </button>
  );
}

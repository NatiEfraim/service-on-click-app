'use client';

import { useEffect, useId, useRef } from 'react';
import { EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';

const EASE_BACK = 'cubic-bezier(.34, 1.56, .64, 1)';

/** transform-origin of a part: centre of its own box, its bottom, its start edge, or a point of the picture. */
const CENTER = { transformBox: 'fill-box', transformOrigin: 'center' };
const BOTTOM = { transformBox: 'fill-box', transformOrigin: '50% 100%' };
const LEFT = { transformBox: 'fill-box', transformOrigin: '0 50%' };
const HIDDEN = { opacity: 0 };

/** The computer (the site): code is typed on the screen while the tower's fan spins and its light comes on. */
function Pc({ clip }) {
  return (
    <>
      <defs>
        <clipPath id={clip}>
          <rect x="4.5" y="9" width="25" height="15.5" rx=".8" />
        </clipPath>
      </defs>
      <g fill="none" stroke="black" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
        <g style={BOTTOM}>
          <path d="M14 26 L13 31.5 H21 L20 26" fill="#C9CFD8" />
          <path d="M10.5 32 H23.5" />
          <rect x="2.5" y="7" width="29" height="19.5" rx="2" fill="#E4E7EB" />
          <rect x="4.5" y="9" width="25" height="15.5" rx=".8" fill="#2E3440" />
          <g clipPath={`url(#${clip})`}>
            <path data-part="ln" d="M7 12 H16" stroke="#E2763F" strokeWidth="1.5" style={{ ...LEFT, ...HIDDEN }} />
            <path data-part="ln" d="M9 15 H21" stroke="#7BD88F" strokeWidth="1.5" style={{ ...LEFT, ...HIDDEN }} />
            <path data-part="ln" d="M9 18 H16" stroke="#BFE3F2" strokeWidth="1.5" style={{ ...LEFT, ...HIDDEN }} />
            <path data-part="ln" d="M7 21 H17" stroke="#F2C14E" strokeWidth="1.5" style={{ ...LEFT, ...HIDDEN }} />
            <rect data-part="cur" x="7" y="11" width="1.2" height="2" fill="#fff" stroke="none" style={HIDDEN} />
          </g>
          <g style={BOTTOM}>
            <rect x="31.5" y="12" width="9" height="20" rx="1.5" fill="#F0B398" />
            <path d="M33.5 15.5 H38.5 M33.5 18 H38.5" stroke="#C9785B" strokeWidth="1.2" />
            <circle data-part="led" cx="36" cy="27.5" r="1.3" fill="#7E7E7E" style={CENTER} />
            <g data-part="fan" style={{ transformBox: 'view-box', transformOrigin: '36px 22.5px' }}>
              <circle cx="36" cy="22.5" r="2.2" fill="#fff" strokeWidth="1" />
              <path d="M36 20.3 V24.7 M33.8 22.5 H38.2" strokeWidth=".9" />
            </g>
          </g>
        </g>
      </g>
    </>
  );
}

/** The phone (the app): a screen builds itself block by block under a passing shine. */
function Phone({ clip }) {
  return (
    <>
      <defs>
        <clipPath id={clip}>
          <rect x="14" y="7" width="14" height="27" rx="1" />
        </clipPath>
      </defs>
      <g fill="none" stroke="black" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
        <g data-part="ph" style={CENTER}>
          <rect x="12.5" y="3.5" width="17" height="35" rx="3.2" fill="#3F4756" />
          <rect x="14" y="7" width="14" height="27" rx="1" fill="#F4F6F9" strokeWidth="1" />
          <g clipPath={`url(#${clip})`}>
            <g>
              <rect x="14" y="7" width="14" height="4" fill="#DDE2E8" stroke="none" />
              <rect x="15.5" y="12.5" width="11" height="6" rx=".8" fill="#DDE2E8" stroke="none" />
              <path d="M15.5 20.6 H26.5 M15.5 22.6 H23.5 M15.5 24.6 H25.5" stroke="#DDE2E8" strokeWidth="1.1" />
              <rect x="15.5" y="26.8" width="5.2" height="2.6" rx="1.3" fill="#DDE2E8" stroke="none" />
            </g>
            <g data-part="s1" style={HIDDEN}>
              <rect x="14" y="7" width="14" height="4" fill="#E2763F" stroke="none" />
            </g>
            <g data-part="s2" style={{ ...CENTER, ...HIDDEN }}>
              <rect x="15.5" y="12.5" width="11" height="6" rx=".8" fill="#BFE3F2" stroke="none" />
              <path d="M17 17.5 L19.5 15 L21.5 17 L23 15.8 L25 17.5" stroke="#6C8BD9" strokeWidth=".9" />
              <circle cx="24.6" cy="14.2" r=".9" fill="#F2C14E" stroke="none" />
            </g>
            <g data-part="s3" style={{ ...LEFT, ...HIDDEN }}>
              <path d="M15.5 20.6 H26.5 M15.5 22.6 H23.5 M15.5 24.6 H25.5" stroke="#8A94A3" strokeWidth="1.1" />
            </g>
            <g data-part="s4" style={{ ...CENTER, ...HIDDEN }}>
              <rect x="15.5" y="26.8" width="5.2" height="2.6" rx="1.3" fill="#3BB273" stroke="none" />
            </g>
            <rect data-part="shine" x="10" y="7" width="3" height="27" fill="#fff" stroke="none" style={HIDDEN} transform="skewX(-15)" />
          </g>
          <path d="M19 5.3 H23" stroke="#9AA3AE" strokeWidth="1" />
          <circle cx="21" cy="36.2" r="1" fill="#9AA3AE" stroke="none" />
        </g>
      </g>
    </>
  );
}

/** Every move ends on the built picture and holds there (fill: both), so the scene can be reversed back to its start. */
function playPc(svg, animate) {
  const lines = [...svg.querySelectorAll('[data-part="ln"]')];
  lines.forEach((line, i) =>
    animate(line, [{ opacity: 1, transform: 'scaleX(0)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: i * 180, easing: 'steps(6, end)' }),
  );
  // the cursor runs along each line as it is typed and rests at the end of the last one
  const rows = [[7, 11], [9, 14], [9, 17], [7, 20]];
  const typed = rows.flatMap(([x, y], i) => [
    { opacity: 1, transform: `translate(0, ${y - 11}px)`, offset: (i * 0.12) / 0.46 },
    { opacity: 1, transform: `translate(${[9, 12, 7, 10][i] + 0.5 + (x - 7)}px, ${y - 11}px)`, offset: (i * 0.12 + 0.1) / 0.46 },
  ]);
  animate(svg.querySelector('[data-part="cur"]'), typed, { duration: 700 });
  animate(svg.querySelector('[data-part="fan"]'), [{ transform: 'rotate(0)' }, { transform: 'rotate(720deg)' }], { duration: 1100, easing: EASE_IN_OUT });
  animate(svg.querySelector('[data-part="led"]'), [{ fill: '#7E7E7E' }, { fill: '#3BB273' }], { duration: 180 });
}

function playPhone(svg, animate) {
  animate(svg.querySelector('[data-part="shine"]'), [
    { opacity: 0.8, transform: 'skewX(-15deg) translateX(0)' },
    { opacity: 0.8, transform: 'skewX(-15deg) translateX(22px)', offset: 0.9 },
    { opacity: 0, transform: 'skewX(-15deg) translateX(22px)' },
  ], { duration: 500, easing: EASE_IN_OUT });
  [['s1', 'translateY(-4px)'], ['s2', 'scale(.6)'], ['s3', 'scaleX(0)'], ['s4', 'scale(0)']].forEach(([name, from], i) =>
    animate(svg.querySelector(`[data-part="${name}"]`), [{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], {
      duration: 320,
      delay: 350 + i * 150,
      easing: i === 1 || i === 3 ? EASE_BACK : EASE_OUT,
    }),
  );
  animate(svg.querySelector('[data-part="ph"]'), [{ transform: 'none' }, { transform: 'scale(1.04)', offset: 0.5 }, { transform: 'none' }], {
    duration: 400,
    delay: 1050,
    easing: EASE_OUT,
  });
}

/**
 * The site's computer or the app's phone as a small scene. It plays to its built picture and holds there while the
 * nearest `hoverHost` ancestor is hovered or `active` is set, and plays back to the start when neither is true.
 * Becoming active while already shown does not restart it. Under reduced motion it jumps between the two pictures.
 */
export function DeviceArt({ kind, size = 44, hoverHost, active = false }) {
  const svgRef = useRef(null);
  const running = useRef([]);
  const hovered = useRef(false);
  const activeRef = useRef(active);
  const clip = `device-${useId().replace(/:/g, '')}`;

  function show() {
    const list = running.current;
    if (list.length === 0) {
      const svg = svgRef.current;
      if (!svg) return;
      const animate = (element, frames, options) => {
        if (element) list.push(element.animate(frames, { ...options, fill: 'both' }));
      };
      (kind === 'pc' ? playPc : playPhone)(svg, animate);
      if (prefersReducedMotion()) list.forEach((animation) => animation.finish());
      return;
    }
    // already built or on its way there: carry on, never restart; only turn back if it was heading home
    if (list[0].playbackRate < 0) list.forEach((animation) => animation.reverse());
  }

  function hide() {
    const list = running.current;
    if (list.length === 0) return;
    if (prefersReducedMotion()) {
      list.forEach((animation) => animation.cancel());
      running.current = [];
      return;
    }
    if (list[0].playbackRate > 0) list.forEach((animation) => animation.reverse());
  }

  function sync() {
    if (hovered.current || activeRef.current) show();
    else hide();
  }

  useEffect(() => {
    const host = hoverHost ? svgRef.current?.closest(hoverHost) : null;
    if (!host) return undefined;
    const enter = () => {
      hovered.current = true;
      sync();
    };
    const leave = () => {
      hovered.current = false;
      sync();
    };
    host.addEventListener('pointerenter', enter);
    host.addEventListener('pointerleave', leave);
    return () => {
      host.removeEventListener('pointerenter', enter);
      host.removeEventListener('pointerleave', leave);
    };
    // sync reads only refs and `kind`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoverHost, kind]);

  useEffect(() => {
    activeRef.current = active;
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => () => running.current.forEach((animation) => animation.cancel()), []);

  return (
    <svg ref={svgRef} className="device-art" viewBox="0 0 42 42" width={size} height={size} aria-hidden="true" focusable="false">
      {kind === 'pc' ? <Pc clip={clip} /> : <Phone clip={clip} />}
    </svg>
  );
}

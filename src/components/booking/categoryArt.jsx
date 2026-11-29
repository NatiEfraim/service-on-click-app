'use client';

import { SharedCarArtwork } from './SharedCarArtwork';

/**
 * The drawings of the category / domain pictures that animate (CategoryArtwork plays them): each picture redrawn with
 * the parts that move isolated in groups, named by `data-scene-part` or by a class the sequences look for.
 */

/**
 * הובלות: the boxes that stack into a pyramid beside the truck (x, y, colour - bottom row of 3, middle 2, top 1). Small
 * and close to the truck, at the foot of the short ramp, so the stack stays inside the picture's frame.
 */
const PYRAMID_BOXES = [
  [-9.4, 32, '#D9A46A'], [-6.2, 32, '#E3B27A'], [-3, 32, '#C98F55'],
  [-7.8, 28.8, '#E0B887'], [-4.6, 28.8, '#D29A5E'],
  [-6.2, 25.6, '#E2763F'],
];

/** Existing category illustrations with the parts that move isolated in SVG groups. */
export const ARTWORK = {
  '/icons/domains/1.svg': { viewBox: '0 0 42 42', art: <SharedCarArtwork /> },
  '/icons/domains/2.svg': {
    viewBox: '0 0 48 48',
    art: (
      <g fill="none">
        <path d="M4 20 L24 7 L44 20 V42 H4Z" fill="#E1EAF2" stroke="#26232B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M2.5 20.5 L24 6 L45.5 20.5" stroke="#48657B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="11" y="23" width="26" height="19" fill="#4A5563" stroke="#26232B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        {/* a D-Max style pickup: bed at the back, cab, hood; it parks wholly inside the door frame */}
        <g data-scene-part="pickup" style={{ transformBox: 'view-box', transformOrigin: '0 0' }}>
          <g transform="translate(12.2 24.6)">
            <path d="M1 8 H10.5 V5 Q10.5 4 11.5 4 H16.5 L19.5 8.3 H22 Q23.5 8.6 23.5 10.4 V13.6 H1 Z" fill="#8E9AA6" stroke="#26232B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12.3 5.5 H16 L18 8.2 H12.3 Z" fill="#D9F1F7" stroke="#26232B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" />
            <path d="M1 8 H10.5 M21.6 10.4 H23" stroke="#26232B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.1" />
            <circle cx="5.5" cy="14" r="2.4" fill="#33404C" stroke="#26232B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="18.8" cy="14" r="2.4" fill="#33404C" stroke="#26232B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
        <g data-scene-part="garage-door" style={{ transformBox: 'view-box', transformOrigin: '24px 23px' }}>
          <rect x="11" y="23" width="26" height="19" fill="#B0C4D5" stroke="#26232B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11 27.8 H37 M11 32.5 H37 M11 37.2 H37" stroke="#7F98AD" strokeWidth="1.2" />
        </g>
        <path d="M2 42 H46" stroke="#26232B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ),
  },
  // ציוד גברים: the ♂ of the original picture; small ties float up from its ring (as the hearts of ציוד נשים)
  '/icons/domains/3.svg': {
    viewBox: '0 0 24 24',
    art: (
      <g fill="none">
        <g stroke="#81bcdb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="10" cy="14" r="6" />
          <path d="M14.2 9.8 L20 4 M14 4 H20 V10" />
        </g>
        <path data-scene-part="tie-0" className="category-art-scene-effect" d="M2.7 4.5 H4.3 L4 5.5 L4.6 8.1 L3.5 8.9 L2.4 8.1 L3 5.5 Z" fill="#81bcdb" />
        <path data-scene-part="tie-1" className="category-art-scene-effect" d="M8.7 2.5 H10.3 L10 3.5 L10.6 6.1 L9.5 6.9 L8.4 6.1 L9 3.5 Z" fill="#81bcdb" />
        <path data-scene-part="tie-2" className="category-art-scene-effect" d="M13.2 4.5 H14.8 L14.5 5.5 L15.1 8.1 L14 8.9 L12.9 8.1 L13.5 5.5 Z" fill="#81bcdb" />
      </g>
    ),
  },
  // ציוד נשים: the ♀ of the original picture; small hearts float up from its ring
  '/icons/domains/4.svg': {
    viewBox: '0 0 24 24',
    art: (
      <g fill="none">
        <g stroke="#db95d8" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="9" r="6" />
          <path d="M12 15 V22 M8 19 H16" />
        </g>
        <path data-scene-part="heart-0" className="category-art-scene-effect" d="M6.5 4.6 C4.7 3.3 5.3 1.6 6.5 2.6 C7.7 1.6 8.3 3.3 6.5 4.6 Z" fill="#db95d8" />
        <path data-scene-part="heart-1" className="category-art-scene-effect" d="M17.5 4.1 C15.7 2.8 16.3 1.1 17.5 2.1 C18.7 1.1 19.3 2.8 17.5 4.1 Z" fill="#db95d8" />
        <path data-scene-part="heart-2" className="category-art-scene-effect" d="M12 2.2 C10.2 0.9 10.8 -0.8 12 0.2 C13.2 -0.8 13.8 0.9 12 2.2 Z" fill="#db95d8" />
      </g>
    ),
  },
  '/icons/domains/5.svg': {
    viewBox: '0 0 37 31',
    art: (
      <g fill="none">
        <g stroke="#26232B" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
          <path d="m11 21 6-6 18 7c-6 2-12 0-18-3l-5 5" fill="#A9ACB0" />
          <circle cx="6" cy="24" r="5" fill="#fff" />
          <g className="category-art-part category-art-pivot" style={{ transformOrigin: "17px 15px", "--art-preview": "rotate(-12deg)", "--art-full": "rotate(46deg)" }}>
            <path d="m11 9 6 6L35 7c-6-2-12 0-18 5l-5-5" fill="#D9D9D9" />
            <circle cx="6" cy="6" r="5" fill="#fff" />
          </g>
          <circle cx="17" cy="15" r="1" fill="#26232B" />
        </g>
      </g>
    ),
  },
  // הובלות: the back door drops into a ramp and the boxes stack into a pyramid beside the truck (truckUnload.js)
  '/icons/domains/8.svg': {
    viewBox: '0 0 42 42',
    art: (
      <g fill="none" stroke="black" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
        <path data-scene-part="ground" className="category-art-scene-effect" d="M-10.5 35.2 H3" stroke="#C9C2B8" strokeWidth="1" strokeDasharray="1.5 2" />
        {PYRAMID_BOXES.map(([x, y, color], i) => (
          <g key={i} data-scene-part="box" className="category-art-scene-effect">
            <rect x={x} y={y} width="3" height="3.2" rx=".6" fill={color} strokeWidth="1" />
            <path d={`M${x + 1.5} ${y} V${y + 1.4}`} stroke="#9B6A3C" strokeWidth=".7" />
          </g>
        ))}
        <g data-scene-part="truck">
          <path d="M33.25 31.5H36.75C37.7 31.5 38.5 30.7 38.5 29.75V23.36C38.5 22.97 38.36 22.58 38.12 22.27L32.03 14.66C31.69 14.24 31.19 14 30.66 14H24.5V31.5Z" fill="#E4E7EB" />
          <path d="M27 16.5 H30.2 L34.5 22 H27 Z" fill="#BFE3F2" strokeWidth="1" />
          <g data-scene-part="cargo">
            <path d="M24.5 31.5V10.5C24.5 8.57 22.93 7 21 7H7C5.07 7 3.5 8.57 3.5 10.5V29.75C3.5 30.72 4.28 31.5 5.25 31.5H8.75" fill="#F0B398" />
            <path d="M10 13 H18 M10 17.5 H15" stroke="#C9785B" strokeWidth="1.6" />
          </g>
          <rect data-scene-part="door" x="2.1" y="15.5" width="1.8" height="16" rx=".6" fill="#E08A68" style={{ transformBox: 'fill-box', transformOrigin: 'center bottom' }} />
          <path d="M26.25 31.5H15.75" />
          <circle cx="29.75" cy="31.5" r="3.5" fill="#7E7E7E" />
          <circle cx="12.25" cy="31.5" r="3.5" fill="#7E7E7E" />
          <g data-scene-part="wheel" style={{ transformOrigin: '12.25px 31.5px', transformBox: 'view-box' }}><path d="M12.25 29 V34 M9.75 31.5 H14.75" stroke="#fff" /></g>
          <g data-scene-part="wheel" style={{ transformOrigin: '29.75px 31.5px', transformBox: 'view-box' }}><path d="M29.75 29 V34 M27.25 31.5 H32.25" stroke="#fff" /></g>
        </g>
      </g>
    ),
  },
  // מזון מחוץ ליחידה: the sandwich builds itself layer by layer (bread, cheese, lettuce, tomato, the top slice), then squashes
  '/icons/domains/10.svg': {
    viewBox: '0 0 48 48',
    art: (
      <g stroke="#30251E" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <g data-scene-part="sw-all" style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}>
          <g data-scene-part="sw-layer-0" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
            <path d="M6 31 L35 28 L42 31 V35 Q42 37 39 38 L15 42 Q11 43 8 40 L6 37 Z" fill="#D49552" />
            <path d="M6 31 L33 25 Q36 25 42 31 L15 37 Z" fill="#FFE0A5" />
          </g>
          <g data-scene-part="sw-layer-1" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
            <path d="M6 30 L34 24 L42 29 L18 35 L15 37 L12 35 Q8 36 6 32 Z" fill="#F3BD54" />
          </g>
          <g data-scene-part="sw-layer-2" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
            <path d="M6 28 C9 25 12 29 15 26 S21 26 25 24 S31 25 34 22 L42 27 Q40 31 35 30 Q33 32 29 32 Q26 34 21 33 Q17 36 13 34 Q9 35 6 31 Z" fill="#83B860" />
          </g>
          <g data-scene-part="sw-layer-3" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
            <ellipse cx="25" cy="29" rx="9" ry="4" transform="rotate(-12 25 29)" fill="#DA4D42" />
            <ellipse cx="25" cy="28.5" rx="7" ry="2.5" transform="rotate(-12 25 28.5)" fill="#F57C67" stroke="none" />
            <path d="M21 29 L23 28 M26 28 L28 27 M27 30 L29 29" stroke="#FFE0AB" strokeWidth="1.1" />
          </g>
          <g data-scene-part="sw-layer-4" style={{ transformBox: 'fill-box', transformOrigin: '0% 50%' }}>
            <path d="M6 28 L32 16 L42 26 V29 Q42 31 39 32 L16 36 Q12 37 9 34 L6 31 Z" fill="#D79B57" />
            <path d="M6 28 L31 16 Q33 15 36 17 L41 24 Q44 27 40 28 L16 33 Q12 34 9 32 Z" fill="#F8DDA5" />
            <path d="M12 29 L31 20 M16 30 L35 22" stroke="#C4864E" strokeWidth="1.15" />
          </g>
        </g>
      </g>
    ),
  },
  // מזון בתוך היחידה: the pot's lid flips open, the vegetables are tossed in one by one, water splashes up
  '/icons/domains/11.svg': {
    viewBox: '0 0 48 48',
    art: (
      <g stroke="#262832" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 29 H7 Q4 29 4 26 Q4 24 7 24 H11 M37 29 H41 Q44 29 44 26 Q44 24 41 24 H37" fill="#92A0B1" />
        <ellipse cx="24" cy="23" rx="14" ry="4.5" fill="#434D61" />
        <g data-scene-part="pot-ing-0" className="category-art-ingredient">
          <path d="M20 25 C16 21 13 21 14 17 Q15 14 18 17 Q22 13 24 17 Q25 20 23 22 L21 24 L22 27 Z" fill="#76AD67" />
        </g>
        <g data-scene-part="pot-ing-1" className="category-art-ingredient">
          <path d="M25 26 L27 19 Q30 17 33 20 Q33 22 25 26 Z" fill="#EE9D53" />
          <path d="M30 19 Q29 16 31 15 M31 20 Q34 17 35 18" stroke="#659855" strokeWidth="1.5" />
        </g>
        <g data-scene-part="pot-ing-2" className="category-art-ingredient">
          <path d="M26 23 Q27 19 31 19 Q35 19 35 23 Q34 27 31 27 Q27 27 26 23 Z" fill="#E96C5C" />
          <path d="M30 20 L31 18 L33 20" stroke="#639254" strokeWidth="1.4" />
        </g>
        <path d="M10 23 Q24 29 38 23 L36 35 Q35 40 29 40 H19 Q13 40 12 35 Z" fill="#A9B7C8" />
        <path d="M16 28 L17 34 Q18 37 21 37" fill="none" stroke="#E3EDF4" strokeWidth="2" />
        {/* the splash: four drops jump out of the water once the vegetables land */}
        {[[-6, -6], [-3, -9], [3, -9], [6, -6]].map(([x, y], i) => (
          <circle key={i} data-scene-part={`pot-drop-${i}`} data-x={x} data-y={y} className="category-art-scene-effect" cx="24" cy="21" r="1.2" fill="#8FC7E8" stroke="none" />
        ))}
        <g data-scene-part="pot-lid" className="category-art-food-top">
          <path d="M20 16 V14 Q20 12 22 12 H26 Q28 12 28 14 V16" fill="#6B7689" />
          <path d="M9 22 Q10 16 24 16 Q38 16 39 22 Q38 25 24 25 Q10 25 9 22 Z" fill="#CDDAE5" />
          <path d="M10 22 Q24 25 38 22" fill="none" />
        </g>
      </g>
    ),
  },
  '/icons/domains/13.svg': {
    viewBox: '0 0 48 48',
    art: (
      <g stroke="#23343A" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        {/* the wall jolts back when the bit bites; the hole opens as the drill pulls out */}
        <g data-scene-part="wall" style={{ transformBox: 'view-box', transformOrigin: '39.5px 40px' }}>
          <rect x="34" y="9" width="11" height="31" rx="1.8" fill="#F4DCCB" />
          <g stroke="none">
            <rect x="34.6" y="9.6" width="9.8" height="5.8" rx="1" fill="#E2A884" />
            <rect x="34.6" y="17.6" width="4.3" height="5.8" rx="1" fill="#C98663" />
            <rect x="41.1" y="17.6" width="3.3" height="5.8" rx="1" fill="#E2A884" />
            <rect x="34.6" y="25.6" width="9.8" height="5.8" rx="1" fill="#C98663" />
            <rect x="34.6" y="33.6" width="4.3" height="5.8" rx="1" fill="#E2A884" />
            <rect x="41.1" y="33.6" width="3.3" height="5.8" rx="1" fill="#C98663" />
          </g>
          <ellipse data-scene-part="drill-hole" className="category-art-scene-effect" cx="34.6" cy="21.5" rx="1" ry="1.8" fill="#3D2B22" stroke="none" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
        </g>
        {/* dust: six specks burst from the hole and settle */}
        <g fill="#C9956F" stroke="none">
          {[[-4, -6, 1.4], [-7, -1, 1.1], [-5.5, 4.5, 1.2], [-9.5, -4.5, 0.8], [-10, 3, 0.9], [-3, 7, 0.7]].map(([dx, dy, r], i) => (
            <circle key={i} data-scene-part={`drill-dust-${i}`} data-dx={dx} data-dy={dy} className="category-art-scene-effect" cx="34" cy="21.5" r={r} style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
          ))}
        </g>
        <g data-scene-part="drill" style={{ transformBox: 'view-box', transformOrigin: '15px 26px' }}>
          <rect x="27" y="20.1" width="6.8" height="2.8" rx=".6" fill="#9AA6AD" strokeWidth="1" />
          {/* the bit's spiral: dashes that run along it read as spinning */}
          <path data-scene-part="drill-spin" d="M27.6 21.5 H33.4" stroke="#23343A" strokeWidth="1.8" strokeLinecap="butt" strokeDasharray="0.9 1.5" opacity=".55" />
          <path d="M8 27 H17.5 L15.5 37.2 H9.2 Z" fill="#A9DCE1" />
          <rect x="5.6" y="36.8" width="13.8" height="4.4" rx="1.4" fill="#3F8F99" />
          <rect x="3.6" y="16" width="20" height="11.2" rx="3.4" fill="#5FB3BD" />
          <path d="M7 18.6 H16" stroke="#FFFFFF" strokeWidth="1.2" opacity=".55" />
          <path d="M5 25 H22" stroke="#3F8F99" strokeWidth="1" opacity=".6" />
          <path d="M23.2 17.8 H25.6 Q27.6 17.8 27.6 19.8 V23.2 Q27.6 25.2 25.6 25.2 H23.2 Z" fill="#4F6970" />
          <path d="M12 30 H14.6" strokeWidth="1" />
        </g>
      </g>
    ),
  },
  '/icons/requester/clearance-grant.svg': {
    viewBox: '0 0 32 32',
    art: (
      <g fill="none">
        <rect x="3.5" y="7" width="25" height="18" rx="2" fill="#F5DE9A" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <g className="category-art-part" style={{ "--art-preview": "translateY(-1px)", "--art-full": "translateY(-3px)" }}>
          <circle cx="11" cy="14" r="2.6" fill="#E9A23B" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6.8 21 C7.5 18.5 9 17.6 11 17.6 C13 17.6 14.5 18.5 15.2 21 Z" fill="#E9A23B" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <path d="M18.5 13 H25 M18.5 16.5 H25 M18.5 20 H22.5" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ),
  },
  '/icons/requester/removable-media.svg': {
    viewBox: '0 0 32 32',
    art: (
      <g fill="none" transform="rotate(-45 16 16)">
        <rect x="3.5" y="12.5" width="6.5" height="7" rx="0.8" fill="#C9CDD8" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5.8 15 H7.2 M5.8 17 H7.2" stroke="#26232B" strokeWidth="1.2" strokeLinecap="round" />
        <rect x="9.5" y="10.5" width="17" height="11" rx="2.6" fill="#5B6FC9" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M13 13.5 V18.5" stroke="#8FA0E6" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="22.5" cy="16" r="1.3" fill="#C7D0F5" />
        <circle className="category-art-light" cx="22.5" cy="16" r="1.4" fill="#7CF29A" />
        <g data-scene-part="usb-cap" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
          <rect x="2" y="10.5" width="11" height="11" rx="2.4" fill="#3F52A8" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 13.5 V18.5" stroke="#8FA0E6" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      </g>
    ),
  },
  '/icons/requester/security-incident.svg': {
    viewBox: '0 0 32 32',
    art: (
      // an eye (monitoring) that turns like a coin into a flashing alarm light
      <g fill="none">
        <g data-scene-part="incident-coin" style={{ transformBox: 'view-box', transformOrigin: '16px 16px' }}>
          <g data-scene-part="incident-eye">
            <path d="M2.5 16 C6.5 9 11 6.5 16 6.5 C21 6.5 25.5 9 29.5 16 C25.5 23 21 25.5 16 25.5 C11 25.5 6.5 23 2.5 16 Z" fill="#DCE4F7" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <g data-scene-part="incident-pupil">
              <circle cx="16" cy="16" r="5" fill="#3E5C8A" stroke="#26232B" strokeWidth="1.6" />
              <circle cx="17.5" cy="14.5" r="1.4" fill="#FFFFFF" />
            </g>
          </g>
          <g data-scene-part="incident-alarm" className="category-art-scene-effect">
            <path d="M9 22 V15 a7 7 0 0 1 14 0 V22 Z" fill="#E8826A" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="6" y="22" width="20" height="5" rx="1.5" fill="#9AA3AE" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12.5 15.5 a3.5 3.5 0 0 1 3.5 -3.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
            <g data-scene-part="incident-rays" className="category-art-scene-effect" stroke="#F2A53A" strokeWidth="1.8" strokeLinecap="round">
              <path d="M16 2.5 V5 M5 7 L7 9 M27 7 L25 9 M2.5 16 H5 M29.5 16 H27" />
            </g>
          </g>
        </g>
      </g>
    ),
  },
  '/icons/requester/folder-permission.svg': {
    viewBox: '0 0 32 32',
    art: (
      <g fill="none">
        <path d="M3.5 9 a2 2 0 0 1 2 -2 H12 L14.5 9.5 H26.5 a2 2 0 0 1 2 2 V24 a2 2 0 0 1 -2 2 H5.5 a2 2 0 0 1 -2 -2 Z" fill="#E0A94A" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3.5 13 H28.5 V24 a2 2 0 0 1 -2 2 H5.5 a2 2 0 0 1 -2 -2 Z" fill="#F2C46D" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle data-scene-part="folder-glow" className="category-art-scene-effect" cx="16" cy="19" r="9" fill="#7CF29A" />
        <g data-scene-part="folder-shackle" style={{ transformBox: 'view-box', transformOrigin: '23.5px 17px' }}>
          <path d="M17.5 17 V14.5 a3 3 0 0 1 6 0 V17" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <rect x="15.5" y="17" width="10" height="7.5" rx="1.4" fill="#5B6FC9" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="20.5" cy="20.7" r="1.1" fill="#FFFFFF" />
      </g>
    ),
  },
  '/icons/requester/manta-permission.svg': {
    viewBox: '0 0 32 32',
    art: (
      <g fill="none">
        <rect x="3.5" y="5.5" width="25" height="21" rx="2" fill="#DCE4F7" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3.5 10.5 H28.5" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="6.5" cy="8" r=".6" fill="#26232B" />
        <circle cx="9" cy="8" r=".6" fill="#26232B" />
        <path d="M7 14.5 H15" stroke="#6C86C9" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="18.5" y="12.8" width="7" height="3.4" rx="1.7" fill="#C9CDD8" stroke="#26232B" strokeWidth="1.1" />
        <rect data-scene-part="switch-on-0" className="category-art-scene-effect" x="18.5" y="12.8" width="7" height="3.4" rx="1.7" fill="#2FA85A" stroke="#26232B" strokeWidth="1.1" />
        <circle data-scene-part="switch-knob-0" cx="20.2" cy="14.5" r="1.3" fill="#FFFFFF" stroke="#26232B" strokeWidth="0.9" />
        <path d="M7 18.5 H15" stroke="#6C86C9" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="18.5" y="16.8" width="7" height="3.4" rx="1.7" fill="#C9CDD8" stroke="#26232B" strokeWidth="1.1" />
        <rect data-scene-part="switch-on-1" className="category-art-scene-effect" x="18.5" y="16.8" width="7" height="3.4" rx="1.7" fill="#2FA85A" stroke="#26232B" strokeWidth="1.1" />
        <circle data-scene-part="switch-knob-1" cx="20.2" cy="18.5" r="1.3" fill="#FFFFFF" stroke="#26232B" strokeWidth="0.9" />
        <path d="M7 22.5 H15" stroke="#6C86C9" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="18.5" y="20.8" width="7" height="3.4" rx="1.7" fill="#C9CDD8" stroke="#26232B" strokeWidth="1.1" />
        <rect data-scene-part="switch-on-2" className="category-art-scene-effect" x="18.5" y="20.8" width="7" height="3.4" rx="1.7" fill="#2FA85A" stroke="#26232B" strokeWidth="1.1" />
        <circle data-scene-part="switch-knob-2" cx="20.2" cy="22.5" r="1.3" fill="#FFFFFF" stroke="#26232B" strokeWidth="0.9" />
      </g>
    ),
  },
  '/icons/requester/network-folder.svg': {
    viewBox: '0 0 32 32',
    art: (
      <g fill="none">
        <path d="M3.5 6 a2 2 0 0 1 2 -2 H11 L13 6 H22.5 a2 2 0 0 1 2 2 V15 a2 2 0 0 1 -2 2 H5.5 a2 2 0 0 1 -2 -2 Z" fill="#8CC79A" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 17 V22 M5 22 H27 M5 22 V25 M27 22 V25 M14 22 V25" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect data-scene-part="net-node-0" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} x="2.5" y="25" width="5" height="4" rx="1" fill="#FFFFFF" stroke="#26232B" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        <rect data-scene-part="net-node-1" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} x="11.5" y="25" width="5" height="4" rx="1" fill="#FFFFFF" stroke="#26232B" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        <rect data-scene-part="net-node-2" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} x="24.5" y="25" width="5" height="4" rx="1" fill="#FFFFFF" stroke="#26232B" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        <circle data-scene-part="net-packet-0" data-dx="-9" className="category-art-scene-effect" cx="14" cy="17" r="1.4" fill="#2C6FD3" />
        <circle data-scene-part="net-packet-1" data-dx="0" className="category-art-scene-effect" cx="14" cy="17" r="1.4" fill="#2C6FD3" />
        <circle data-scene-part="net-packet-2" data-dx="13" className="category-art-scene-effect" cx="14" cy="17" r="1.4" fill="#2C6FD3" />
      </g>
    ),
  },
  '/icons/requester/infosec.svg': {
    viewBox: '0 0 32 32',
    art: (
      // the safe of the category headers (ServiceIcon's SafeIcon): its door opens on a gold glow and a gold shield springs out
      <g fill="none">
        <rect x="4" y="5.5" width="24" height="21" rx="3" fill="#8FB3E8" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="7" y="8.5" width="18" height="15" rx="1.5" fill="#2C3E66" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle data-scene-part="safe-glow" className="category-art-scene-effect" cx="16" cy="16" r="6.5" fill="#F2C14E" />
        <path data-scene-part="safe-item" className="category-art-scene-effect" d="M16 11 L20.5 12.8 V16 C20.5 18.8 18.6 20.8 16 22 C13.4 20.8 11.5 18.8 11.5 16 V12.8 Z" fill="#F2C14E" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <g data-scene-part="safe-door" style={{ transformBox: 'fill-box', transformOrigin: '0% 50%' }}>
          <rect x="7" y="8.5" width="18" height="15" rx="1.5" fill="#C7D8F2" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <g data-scene-part="safe-dial" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
            <circle cx="16" cy="16" r="3.4" fill="#FFFFFF" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M16 12.6 V14.2 M16 17.8 V19.4 M12.6 16 H14.2 M17.8 16 H19.4" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
        <path d="M7 26.5 V28.5 M25 26.5 V28.5" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ),
  },
  '/icons/requester/it.svg': {
    viewBox: '0 0 32 32',
    art: (
      <g fill="none">
        <rect x="3.5" y="5" width="25" height="17" rx="2" fill="#3E5C8A" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="6" y="7.5" width="20" height="12" rx="1" fill="#9ED3F0" />
        <path data-scene-part="chart" d="M7.5 16.5 L11.5 12.5 L14.5 15 L18.5 10.5 L24 15" pathLength="100" stroke="#3E5C8A" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle data-scene-part="chart-dot" className="category-art-scene-effect" cx="24" cy="15" r="1.6" fill="#2FA85A" stroke="#FFFFFF" strokeWidth="0.8" />
        <path d="M12 27 H20 M16 22 V27" stroke="#26232B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ),
  },
};

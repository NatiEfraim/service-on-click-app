'use client';

import { useId } from 'react';

const WINDOW = 'M10.5 6.12496L6.67142 18.3749H35.3287L31.5 6.12496L30.3011 6.02506C24.1111 5.50923 17.8888 5.50923 11.6989 6.02506L10.5 6.12496Z';
const BODY = 'M6.67142 18.3749C5.84104 18.3749 5.12976 18.9581 4.97579 19.7742C4.75395 20.95 4.46427 22.5985 4.375 23.625C4.19072 25.7441 4.67332 29.0847 4.99301 30.9659C5.13257 31.7872 5.84442 32.3749 6.67755 32.3749L28 32.3747L35.3225 32.3749C36.1557 32.3749 36.8674 31.7872 37.0071 30.9659C37.3266 29.0847 37.8093 25.7441 37.625 23.625C37.5357 22.5985 37.2461 20.95 37.0242 19.7742C36.8702 18.9581 36.159 18.3749 35.3287 18.3749H6.67142Z';
const PEOPLE = [
  [14.5, '#3BB273', '#C68B62', '#1F1B1A'],
  [21, '#F2C14E', '#E8B48F', '#D9A441'],
  [27.5, '#9B6BD9', '#8D5A3B', '#B4532A'],
];

/** The supplied three-passenger car, with a separate windshield clip for every instance. */
export function SharedCarArtwork() {
  const windowId = useId();
  return (
    <g fill="none" stroke="black" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
      <defs><clipPath id={windowId}><path d={WINDOW} /></clipPath></defs>
      <g data-scene-part="ride-car" style={{ transformBox: 'view-box', transformOrigin: '21px 37px' }}>
        <path d="M8.75 32.375V36.75H14V32.375 M28 32.3747V36.75H33.25V32.375" fill="#3F4756" />
        <path d={WINDOW} fill="#F6D8D8" />
        <g clipPath={`url(#${windowId})`}>
          {PEOPLE.map(([x, shirt, skin, hair]) => (
            <g key={x} data-scene-part="ride-person" className="category-art-scene-effect">
              <path d={`M${x - 4} 19 Q${x - 4} 16.2 ${x} 16.2 Q${x + 4} 16.2 ${x + 4} 19Z`} fill={shirt} strokeWidth="1" />
              <circle cx={x} cy="13.2" r="2.6" fill={skin} strokeWidth="1" />
              <path d={`M${x - 2.6} 12.8 Q${x - 2.6} 10 ${x} 10.2 Q${x + 2.6} 10 ${x + 2.6} 12.8 Q${x} 11.4 ${x - 2.6} 12.8Z`} fill={hair} strokeWidth=".9" />
            </g>
          ))}
          <path d="M12 15 L16 7.5 M15 15 L19 7.5" stroke="#fff" opacity=".8" />
        </g>
        <path d={BODY} fill="#D33D3D" />
        {[10.5, 31.5].map((x) => <circle key={x} data-scene-part="ride-light" className="category-art-scene-effect" cx={x} cy="25.4" r="2.6" fill="#FFE08A" stroke="none" />)}
        <path d="M35 16.625H38.5M7 16.625H3.5M31.5 25.375H31.4825M10.5 25.375H10.4825M22.75 25.375H19.25" />
      </g>
    </g>
  );
}

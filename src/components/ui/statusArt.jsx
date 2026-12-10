// Small line drawings for the status pages (403 / 404 / 500), in the site's ink colours.
const INK = '#3D314A';
const INK_SOFT = '#6E5F7D';
const RED = '#C0392B';

// 403: a closed door, a padlock on it and an ID card beside it
export function LockedDoorArt() {
  return (
    <svg viewBox="0 0 260 260" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M40 222h180" stroke={INK_SOFT} />
      <rect x="80" y="52" width="100" height="170" rx="6" fill="#fff" />
      <rect x="92" y="64" width="76" height="158" rx="3" fill="#F8F7F3" />
      <circle cx="154" cy="146" r="4" fill={INK} />
      <g transform="translate(150 118)">
        <rect x="0" y="22" width="54" height="40" rx="8" fill="#fff" />
        <path d="M12 22v-8a15 15 0 0 1 30 0v8" />
        <circle cx="27" cy="40" r="4" fill={INK} />
        <path d="M27 44v7" />
      </g>
      <g transform="translate(44 70) rotate(-8)">
        <rect width="56" height="72" rx="7" fill="#fff" />
        <circle cx="28" cy="26" r="9" stroke={INK_SOFT} />
        <path d="M14 52h28M18 60h20" stroke={INK_SOFT} />
      </g>
    </svg>
  );
}

// 404: a route that breaks off halfway, in RouteViz's language
export function BrokenRouteArt() {
  return (
    <svg viewBox="0 0 260 260" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" aria-hidden="true">
      <path d="M30 190 C70 190 70 130 110 130" stroke={INK} />
      <path d="M150 130 C190 130 190 70 230 70" stroke={INK_SOFT} strokeDasharray="2 9" />
      <circle cx="30" cy="190" r="9" fill={INK} stroke={INK} />
      <circle cx="110" cy="130" r="9" fill="#fff" stroke={INK} />
      <circle cx="230" cy="70" r="9" fill="#fff" stroke={INK_SOFT} strokeDasharray="3 4" />
      <path d="M124 122l18 16M142 122l-18 16" stroke={RED} />
    </svg>
  );
}

// 500: an unplugged cable with a softly pulsing red dot in the gap (still under reduced motion)
export function UnpluggedArt() {
  return (
    <svg viewBox="0 0 260 260" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" aria-hidden="true">
      <path d="M20 160 H92" stroke={INK} />
      <rect x="92" y="146" width="30" height="28" rx="5" fill="#fff" stroke={INK} />
      <path d="M122 154h12M122 166h12" stroke={INK} />
      <rect x="160" y="146" width="30" height="28" rx="5" fill="#fff" stroke={INK_SOFT} />
      <path d="M160 154h-8M160 166h-8" stroke={INK_SOFT} strokeDasharray="1 5" />
      <path d="M190 160 C215 160 220 110 240 100" stroke={INK_SOFT} />
      <circle className="status-ring" cx="143" cy="160" r="16" stroke={RED} strokeWidth="1.6" />
      <circle cx="143" cy="160" r="4" fill={RED} stroke="none" />
    </svg>
  );
}

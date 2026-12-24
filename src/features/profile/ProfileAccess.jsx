'use client';

import { useRef } from 'react';
import { useFitToWindow } from '@/lib/useFitToWindow';
import './profile.css';

const MIN_HEIGHT = 220;

/** The permissions panel: it ends with the window, and only what is inside it scrolls. `picker` stands beside the content, `note` at the end of the title row. */
export function ProfileAccess({ title, hint, note = null, picker = null, contentKey, children }) {
  const card = useRef(null);
  // with a picker the panel keeps one height, so it does not jump between units
  useFitToWindow(card, MIN_HEIGHT, true, { fill: Boolean(picker) });
  return (
    <section ref={card} className="card fit-card profile-access" aria-label={title}>
      <div className="card-head">
        <h2>{title}</h2>
        {hint ? <span className="hint">{hint}</span> : null}
        {note}
      </div>
      <div className="profile-access-body">
        {picker}
        <div key={contentKey} className="scroll-y profile-access-content" role="region" aria-label={title} tabIndex={0}>
          <div>{children}</div>
        </div>
      </div>
    </section>
  );
}

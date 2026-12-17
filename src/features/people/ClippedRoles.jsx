'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Keeps a row the same height however many roles a person holds: the role chips show within two lines, and when more
 * do not fit, hovering (or focusing) the cell lifts them all into a panel over the rows below. Overflow is measured, so
 * a cell that fits is plain. The children (RoleChips) are untouched; only the box around them clips.
 */
export function ClippedRoles({ children }) {
  const box = useRef(null);
  const [overflowing, setOverflowing] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setOverflowing(el.scrollHeight - el.clientHeight > 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el.firstElementChild ?? el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="ppl-clip" data-overflowing={overflowing || undefined} tabIndex={overflowing ? 0 : undefined} aria-label={overflowing ? 'כל התפקידים' : undefined}>
      <div ref={box} className="ppl-clip-in">
        {children}
      </div>
    </div>
  );
}

'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePresence } from '@/components/ui/usePresence';
import { hiddenCount, placePopover, roleRows } from './rolesPopover';

const OPEN_DELAY_MS = 150;
const CLOSE_DELAY_MS = 160;
const EXIT_MS = 140;

/**
 * Keeps every row the same height: the role chips show on one line, and when more do not fit a quiet "+N נוספים"
 * under them says so. Hovering or focusing the cell opens a panel under it (above, near the window's bottom) listing
 * every role with all its domains. The panel is a fixed layer on the page (a portal): it changes nothing in the table,
 * so nothing moves. `chips` are the row's chips; the children (RoleChips, with its save motion) stay as they are.
 */
export function ClippedRoles({ chips, children }) {
  const panelId = useId();
  const box = useRef(null);
  const cell = useRef(null);
  const panel = useRef(null);
  const timer = useRef(0);
  const [hidden, setHidden] = useState(0);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    const list = el?.firstElementChild;
    if (!el || !list) return undefined;
    const measure = () =>
      setHidden(hiddenCount([...list.children].filter((child) => child.offsetHeight > 0).map((child) => ({ top: child.offsetTop, height: child.offsetHeight })), el.clientHeight));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  const later = useCallback((next, delay) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), delay);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // the panel is fixed: scrolling the page or resizing moves the cell away from it, so it closes - but scrolling the
  // panel's own list keeps it open
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event?.target instanceof Node && panel.current?.contains(event.target)) return;
      setOpen(false);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const overflowing = hidden > 0;
  const presence = usePresence(open && overflowing, EXIT_MS);

  useLayoutEffect(() => {
    const el = panel.current;
    if (!presence.mounted || !el || !cell.current) return;
    const { side, top, left, arrow } = placePopover(cell.current.getBoundingClientRect(), { width: el.offsetWidth, height: el.offsetHeight }, { width: window.innerWidth, height: window.innerHeight });
    el.style.top = `${top}px`;
    el.style.left = `${left}px`;
    el.style.setProperty('--arrow', `${arrow}px`);
    el.dataset.side = side;
  }, [presence.mounted]);

  const shown = open && overflowing;
  const rows = presence.mounted ? roleRows(chips) : [];

  return (
    <div
      ref={cell}
      className="ppl-clip"
      data-overflowing={overflowing || undefined}
      data-open={shown || undefined}
      tabIndex={overflowing ? 0 : undefined}
      aria-describedby={shown ? panelId : undefined}
      onPointerEnter={() => later(true, OPEN_DELAY_MS)}
      onPointerLeave={() => later(false, CLOSE_DELAY_MS)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
    >
      <div ref={box} className="ppl-clip-in">
        {children}
      </div>
      {overflowing ? <span className="ppl-clip-more">+{hidden} נוספים</span> : null}
      {presence.mounted
        ? createPortal(
            <div
              ref={panel}
              id={panelId}
              className="ppl-roles-pop"
              role="tooltip"
              data-closing={presence.closing || undefined}
              onPointerEnter={() => later(true, 0)}
              onPointerLeave={() => later(false, CLOSE_DELAY_MS)}
            >
              <div className="ppl-roles-pop-head">
                {rows.length} תפקידים
              </div>
              <ul className="ppl-roles-pop-list">
                {rows.map((row) => (
                  <li key={row.key}>
                    <span className={`ppl-roles-pop-dot ${row.tone ?? ''}`} aria-hidden="true" />
                    <div>
                      <b>{row.role}</b>
                      {row.domains.length ? <span>{row.domains.join(' · ')}</span> : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

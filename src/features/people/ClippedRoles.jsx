'use client';

import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePresence } from '@/components/ui/usePresence';
import { hiddenCount, OWN_UNIT, placePopover, roleRows } from './rolesPopover';

const OPEN_DELAY_MS = 150;
const CLOSE_DELAY_MS = 160;
const EXIT_MS = 140;

/**
 * Keeps every row the same height: the role chips show on one line, and when more do not fit a quiet "+N נוספים"
 * under them says so; a chip too long for the line is cut with an ellipsis. In both cases hovering or focusing the cell opens a panel under it (above, near the window's bottom) listing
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
  const [cut, setCut] = useState(false);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    const list = el?.firstElementChild;
    if (!el || !list) return undefined;
    const measure = () => {
      setCut([...list.querySelectorAll('.chip')].some((chip) => chip.scrollWidth > chip.clientWidth));
      setHidden(hiddenCount([...list.children].filter((child) => child.offsetHeight > 0).map((child) => ({ top: child.offsetTop, height: child.offsetHeight })), el.clientHeight));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    // a chip can change its text without changing the size of the line
    const texts = new MutationObserver(measure);
    texts.observe(list, { childList: true, characterData: true, subtree: true });
    return () => {
      observer.disconnect();
      texts.disconnect();
    };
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

  const overflowing = hidden > 0 || cut;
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
  // the chips of other units come last, so once anything is hidden some of them are
  const elsewhere = chips.some((chip) => chip.elsewhere && !chip.leaving);
  const byUnit = rows.some((row) => row.unit);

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
      {hidden > 0 ? <span className="ppl-clip-more">+{hidden} נוספים{elsewhere ? ', גם ביחידות נוספות' : ''}</span> : null}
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
                {rows.map((row, index) => (
                  <Fragment key={row.key}>
                    {byUnit && (index === 0 || rows[index - 1].unit !== row.unit) ? <li className="ppl-roles-pop-unit">{row.unit ?? OWN_UNIT}</li> : null}
                    <li>
                      <span className={`ppl-roles-pop-dot ${row.tone ?? ''}`} aria-hidden="true" />
                      <div>
                        <b>{row.role}</b>
                        {row.domains.length ? <span>{row.domains.join(' · ')}</span> : null}
                      </div>
                    </li>
                  </Fragment>
                ))}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

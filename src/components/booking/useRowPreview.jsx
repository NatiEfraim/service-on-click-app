'use client';

import { useEffect, useState } from 'react';
import { usePresence } from '@/components/ui/usePresence';
import { DRAWER_EXIT_MS } from '@/lib/motion';

/**
 * The selected-row effect for a table whose rows open the booking side panel, the same as a row of "קריאות"
 * (.ticket.selected): the row itself is lifted above the panel's dimming, opens a little room above and below, and gets
 * the panel's background with a rounded far end; the panel covers the part of it that runs under the panel.
 * Give it the key of the row that is open (null when none); put `rowAttrs(key)` and `rowClass(key)` on each row, and
 * render `node` once (kept for the callers; nothing is drawn beside the table).
 * - closing: the row stays lifted until the panel and its dimming are gone (DRAWER_EXIT_MS), then settles back, so the
 *   dimming never covers it mid-way (as Ticket's `lingering`)
 * Styles: tr.audit-row-peek.
 */
export function useRowPreview(selectedKey) {
  const open = selectedKey !== null && selectedKey !== undefined;
  const presence = usePresence(open, DRAWER_EXIT_MS);
  const [last, setLast] = useState(null);
  if (open && selectedKey !== last) setLast(selectedKey);
  const shown = open ? selectedKey : presence.mounted ? last : null;
  const closing = presence.closing;

  // the lifted row's cells that run under the panel fade out (none shows cut at its edge), back in once it is gone
  useEffect(() => {
    if (shown === null) return undefined;
    const tr = document.querySelector(`tr[data-preview-row="${CSS.escape(String(shown))}"]`);
    if (!tr) return undefined;
    const mark = () => {
      const page = document.documentElement.clientWidth;
      // the panel is the page's start (right) side, var(--drawer-width) = min(800px, 100vw) wide
      const edge = page - Math.min(800, window.innerWidth);
      Array.from(tr.cells).forEach((cell) => cell.toggleAttribute('data-under-panel', cell.getBoundingClientRect().right > edge + 1));
    };
    mark();
    window.addEventListener('resize', mark);
    return () => {
      window.removeEventListener('resize', mark);
      Array.from(tr.cells).forEach((cell) => cell.removeAttribute('data-under-panel'));
    };
  }, [shown]);

  // a row reached with ‹ › or ↑ ↓ may be out of view, and its table is locked while the panel is open: bring it in
  useEffect(() => {
    if (!open) return;
    document.querySelector(`tr[data-preview-row="${CSS.escape(String(selectedKey))}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open, selectedKey]);

  return {
    rowClass: (key) => (shown !== null && key === shown ? ' audit-row-peek' : ''),
    rowAttrs: (key) => ({ 'data-preview-row': String(key), 'data-closing': shown !== null && key === shown && closing ? true : undefined }),
    node: null,
  };
}

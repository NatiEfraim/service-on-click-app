'use client';

import { useMemo, useRef } from 'react';

/*
 * A scrolling table keeps room for its scroll bar (scrollbar-gutter: stable), and a row's background cannot reach into
 * that room. So the scroller paints it instead: while the pointer is over a body row, the scroller gets --hl-top /
 * --hl-h / --hl-c (where the row is drawn, and its cells' colour), and .tbl-scroll's background draws a band there
 * (screens.css). The band follows scrolling and fades with the cells' own colour transition. Returns props for the scroller.
 */
export function useGutterHover(bodyRef) {
  const row = useRef(null);

  return useMemo(() => {
    const paint = (box) => {
      if (!box?.isConnected) return;
      const tr = row.current;
      if (!tr || !tr.isConnected) {
        box.style.setProperty('--hl-h', '0px');
        return;
      }
      const rect = tr.getBoundingClientRect();
      const color = tr.cells[0] ? getComputedStyle(tr.cells[0]).backgroundColor : 'transparent';
      box.style.setProperty('--hl-top', `${rect.top - box.getBoundingClientRect().top - box.clientTop}px`);
      box.style.setProperty('--hl-h', `${rect.height}px`);
      box.style.setProperty('--hl-c', color);
    };

    // while the row moves (the sort glide) or its cells change colour (a CSS transition), repaint each frame so the band follows
    const follow = (box) => {
      paint(box);
      const tr = row.current;
      const busy = () => Boolean(tr && (tr.getAnimations().length || tr.cells[0]?.getAnimations().length));
      const step = () => {
        if (row.current !== tr || !busy()) return paint(box);
        paint(box);
        requestAnimationFrame(step);
      };
      if (busy()) requestAnimationFrame(step);
    };

    return {
      onMouseOver: (event) => {
        const tr = event.target.closest?.('tr');
        const next = tr && tr.parentElement === bodyRef.current ? tr : null;
        if (next === row.current) return;
        row.current = next;
        follow(event.currentTarget);
      },
      onMouseLeave: (event) => {
        row.current = null;
        paint(event.currentTarget);
      },
      // a click (selecting the row), a colour transition starting or a sort glide: follow the row again
      onClick: (event) => {
        // currentTarget is cleared once the event is handled: keep the scroller now, use it a frame later
        const box = event.currentTarget;
        if (row.current) requestAnimationFrame(() => follow(box));
      },
      onTransitionRun: (event) => {
        if (row.current && event.target.parentElement === row.current) follow(event.currentTarget);
      },
      // the band moves with the row
      onScroll: (event) => {
        if (row.current) paint(event.currentTarget);
      },
    };
  }, [bodyRef]);
}

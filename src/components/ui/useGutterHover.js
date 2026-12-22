'use client';

import { useMemo, useRef } from 'react';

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
      onClick: (event) => {
        const box = event.currentTarget;
        if (row.current) requestAnimationFrame(() => follow(box));
      },
      onTransitionRun: (event) => {
        if (row.current && event.target.parentElement === row.current) follow(event.currentTarget);
      },
      onScroll: (event) => {
        if (row.current) paint(event.currentTarget);
      },
    };
  }, [bodyRef]);
}

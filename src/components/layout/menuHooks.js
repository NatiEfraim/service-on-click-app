'use client';

import { useEffect, useRef, useState } from 'react';
import { MENU_HOVER_CLOSE_MS } from '@/lib/motion';
import { useOutsideClose } from '@/components/ui/useOutsideClose';
import { usePresence } from '@/components/ui/usePresence';

export function useDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const hover = useHoverOpen(setOpen);
  const presence = usePresence(open);
  return { open, setOpen, toggle: () => setOpen((value) => !value), ref, hover, presence };
}

export function useDismiss(open, close) {
  const ref = useRef(null);
  useOutsideClose(open, close, [ref]);
  return ref;
}

export function useHoverOpen(setOpen) {
  const leaveTimer = useRef(null);
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);
  const hoverable = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  return {
    onMouseEnter: () => {
      window.clearTimeout(leaveTimer.current);
      if (hoverable()) setOpen(true);
    },
    onMouseLeave: () => {
      if (!hoverable()) return;
      leaveTimer.current = window.setTimeout(() => setOpen(false), MENU_HOVER_CLOSE_MS);
    },
  };
}

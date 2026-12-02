'use client';

import { useEffect, useState } from 'react';
import { usePresence } from '@/components/ui/usePresence';
import { DRAWER_EXIT_MS } from '@/lib/motion';

export function useRowPreview(selectedKey) {
  const open = selectedKey !== null && selectedKey !== undefined;
  const presence = usePresence(open, DRAWER_EXIT_MS);
  const [last, setLast] = useState(null);
  if (open && selectedKey !== last) setLast(selectedKey);
  const shown = open ? selectedKey : presence.mounted ? last : null;
  const closing = presence.closing;

  useEffect(() => {
    if (shown === null) return undefined;
    const tr = document.querySelector(`tr[data-preview-row="${CSS.escape(String(shown))}"]`);
    if (!tr) return undefined;
    const mark = () => {
      const page = document.documentElement.clientWidth;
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

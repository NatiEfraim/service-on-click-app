'use client';

import { useRef } from 'react';
import { usePresence } from './usePresence';

export const FOLD_EXIT_MS = 260;

export function Fold({ show, className = '', children }) {
  const last = useRef(children);
  if (show) last.current = children;
  const presence = usePresence(Boolean(show), FOLD_EXIT_MS);
  if (!presence.mounted) return null;
  return (
    <div className={`fold${className ? ` ${className}` : ''}`} data-closing={presence.closing || undefined}>
      {show ? children : last.current}
    </div>
  );
}

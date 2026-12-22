'use client';

import { useState } from 'react';
import { usePresence } from './usePresence';

const FOLD_EXIT_MS = 260;

export function Fold({ show, className = '', children }) {
  const [last, setLast] = useState(children);
  if (show && last !== children) setLast(children);
  const presence = usePresence(Boolean(show), FOLD_EXIT_MS);
  if (!presence.mounted) return null;
  return (
    <div className={`fold${className ? ` ${className}` : ''}`} data-closing={presence.closing || undefined}>
      {show ? children : last}
    </div>
  );
}

'use client';

import { useRef } from 'react';
import { usePresence } from './usePresence';

const FADE_EXIT_MS = 200;

export function Fade({ show, as: Tag = 'div', className = '', children, ...rest }) {
  const last = useRef(children);
  if (show) last.current = children;
  const presence = usePresence(Boolean(show), FADE_EXIT_MS);
  if (!presence.mounted) return null;
  return (
    <Tag className={`fade-presence${className ? ` ${className}` : ''}`} data-closing={presence.closing || undefined} inert={presence.closing || undefined} {...rest}>
      {show ? children : last.current}
    </Tag>
  );
}

'use client';

import { useLayoutEffect } from 'react';
import { EASE_OUT, prefersReducedMotion } from '@/lib/motion';

export function useExitGhost(parts, { duration, easing = EASE_OUT }) {
  useLayoutEffect(() => {
    const nodes = parts.map((part) => ({ ...part, node: part.ref.current }));
    return () => {
      if (typeof window === 'undefined') return;
      const reduce = prefersReducedMotion();
      const ghosts = nodes.filter((part) => part.node).map((part) => ({
        source: part.node,
        frames: reduce ? (part.reducedFrames ?? [{ opacity: 1 }, { opacity: 0 }]) : part.frames,
        ghost: part.node.cloneNode(true),
        scrolled: [...part.node.querySelectorAll('*')].map((el, index) => [index, el.scrollTop]).filter(([, top]) => top > 0),
      }));
      queueMicrotask(() => {
        for (const { source, frames, ghost, scrolled } of ghosts) {
          if (source.isConnected) continue;
          ghost.setAttribute('aria-hidden', 'true');
          ghost.removeAttribute('role');
          ghost.inert = true;
          ghost.style.pointerEvents = 'none';
          ghost.style.animation = 'none';
          document.body.appendChild(ghost);
          const all = ghost.querySelectorAll('*');
          for (const [index, top] of scrolled) all[index].scrollTop = top;
          ghost.animate(frames, { duration, easing, fill: 'forwards' }).finished.finally(() => ghost.remove());
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

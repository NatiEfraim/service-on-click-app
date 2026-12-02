'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { prefersReducedMotion } from '@/lib/motion';

const CELEBRATION_MS = { burst: 1700, row: 2600 };

const COLOURS = ['#2FA85A', '#8EE3A8', '#BFE9CF', '#6E5F7D', '#F2C14E', '#5BC488'];

const PIECES = Array.from({ length: 14 }, (_, index) => {
  const angle = (index / 14) * 360 + (index % 2 ? 9 : -9);
  const distance = 26 + (index % 3) * 9;
  return {
    x: Math.round(Math.cos((angle * Math.PI) / 180) * distance),
    y: Math.round(Math.sin((angle * Math.PI) / 180) * distance) - 6,
    rotate: (index * 47) % 360,
    colour: COLOURS[index % COLOURS.length],
    round: index % 3 === 0,
    delay: (index % 4) * 30,
  };
});

const ROW_PIECES = Array.from({ length: 18 }, (_, index) => ({
  left: 3 + index * 5.4,
  top: 18 + (index % 3) * 14,
  x: (index % 2 ? 1 : -1) * (4 + (index % 4) * 3),
  y: 14 + (index % 5) * 4,
  rotate: (index * 53) % 360,
  colour: COLOURS[index % COLOURS.length],
  round: index % 3 === 0,
  delay: 120 + (index % 6) * 90,
}));

export function Celebration({ onDone, className = '', variant = 'burst', rejected = false }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || playing) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setPlaying(true);
    }, { threshold: 0.9 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [playing]);
  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setTimeout(() => done.current(), prefersReducedMotion() ? 0 : CELEBRATION_MS[variant]);
    return () => window.clearTimeout(timer);
  }, [playing, variant]);

  if (variant === 'row') {
    return (
      <span ref={ref} className={`rq-celebrate-row${playing ? ' play' : ''}${rejected ? ' rejected' : ''}`} aria-hidden="true">
        {rejected ? null : ROW_PIECES.map((piece, index) => (
          <i
            key={index}
            className={piece.round ? 'round' : ''}
            style={{ left: `${piece.left}%`, top: `${piece.top}%`, '--x': `${piece.x}px`, '--y': `${piece.y}px`, '--r': `${piece.rotate}deg`, '--c': piece.colour, animationDelay: `${piece.delay}ms` }}
          />
        ))}
      </span>
    );
  }

  return (
    <span ref={ref} className={`rq-celebrate${playing ? ' play' : ''}${rejected ? ' rejected' : ''}${className ? ` ${className}` : ''}`} aria-hidden="true">
      {rejected ? null : <span className="check"><Icon name="check" /></span>}
      {!rejected && PIECES.map((piece, index) => (
        <i
          key={index}
          className={piece.round ? 'round' : ''}
          style={{ '--x': `${piece.x}px`, '--y': `${piece.y}px`, '--r': `${piece.rotate}deg`, '--c': piece.colour, animationDelay: `${piece.delay}ms` }}
        />
      ))}
    </span>
  );
}

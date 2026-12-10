'use client';

import { useEffect, useRef, useState } from 'react';

const secondsUntil = (time) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

export function waitText(seconds) {
  if (seconds <= 0) return 'עכשיו';
  return seconds === 1 ? 'בעוד שנייה' : `בעוד ${seconds} שניות`;
}

export function useCountdown(until, onDone) {
  const [shown, setShown] = useState(() => ({ until, left: until == null ? 0 : secondsUntil(until) }));
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (until == null) return undefined;
    let timer;
    const tick = () => {
      const left = secondsUntil(until);
      setShown({ until, left });
      if (left === 0) {
        done.current?.();
        return;
      }
      timer = setTimeout(tick, Math.max(50, until - Date.now() - (left - 1) * 1000));
    };
    tick();
    return () => clearTimeout(timer);
  }, [until]);

  if (until == null) return 0;
  return shown.until === until ? shown.left : secondsUntil(until);
}

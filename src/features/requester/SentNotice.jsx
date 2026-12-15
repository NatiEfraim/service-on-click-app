'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Feedback';
import { EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';

/** The "request sent" notice above the list: fades, then folds its slot closed when dismissed. */
export function SentNotice({ sent, closing, onDismiss, onClosed }) {
  const slot = useRef(null);
  const animation = useRef(null);

  useEffect(() => () => {
    animation.current?.cancel();
    animation.current = null;
  }, []);

  const dismiss = async () => {
    const element = slot.current;
    if (!element || animation.current) return;

    const reduced = prefersReducedMotion();
    const fadeDuration = reduced ? 180 : 220;
    const fade = element.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: fadeDuration,
      easing: EASE_OUT,
      fill: 'forwards',
    });
    animation.current = fade;
    onDismiss();

    try {
      await fade.finished;
      const collapse = element.animate(
        [{ height: `${element.getBoundingClientRect().height}px` }, { height: '0px' }],
        { duration: reduced ? 180 : 280, easing: EASE_IN_OUT, fill: 'forwards' },
      );
      animation.current = collapse;
      await collapse.finished;
      onClosed();
    } catch (error) {
      if (error.name !== 'AbortError') throw error;
    }
  };

  return (
    <div ref={slot} className="rq-sent-slot" inert={closing}>
      <Notice tone="ok" className="rq-sent" action={<Button size="sm" variant="ghost" icon="x" aria-label="סגירה" onClick={dismiss} />}>
        הקריאה נשלחה בהצלחה. מספר הקריאה: <b className="serial">{sent}</b>
      </Notice>
    </div>
  );
}

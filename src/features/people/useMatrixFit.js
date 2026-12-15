import { useLayoutEffect, useRef } from 'react';

const ROOM_SLACK_PX = 6;

/**
 * Caps the permissions matrix's height so the whole dialog fits in 88% of the window,
 * re-measuring on resize and when the header, summary or reason fold change size.
 * Returns the ref for the matrix wrapper. `ready` re-runs the effect once the matrix exists.
 */
export function useMatrixFit(ready) {
  const matrixWrap = useRef(null);
  useLayoutEffect(() => {
    const wrap = matrixWrap.current;
    const modal = wrap?.closest('.modal');
    if (!wrap || !modal) return undefined;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const part = (selector) => modal.querySelector(selector)?.offsetHeight ?? 0;
        const reveal = modal.querySelector('.ppl-reason-reveal');
        const revealNow = reveal?.offsetHeight ?? 0;
        const revealTarget = reveal?.classList.contains('open') ? reveal.firstElementChild?.scrollHeight ?? 0 : 0;
        const others = part(':scope > header') + part('.mb') - wrap.offsetHeight - revealNow + revealTarget + part(':scope > footer');
        const room = Math.floor(window.innerHeight * 0.88 - others) - ROOM_SLACK_PX;
        const next = `${Math.max(160, room)}px`;
        if (wrap.style.maxHeight !== next) wrap.style.maxHeight = next;
      });
    };
    fit();
    window.addEventListener('resize', fit);
    const observer = new ResizeObserver(fit);
    for (const part of modal.querySelectorAll(':scope > header, :scope > footer, .ppl-head, .ppl-summary, .ppl-reason-reveal')) observer.observe(part);
    const flips = new MutationObserver(fit);
    const reveal = modal.querySelector('.ppl-reason-reveal');
    if (reveal) flips.observe(reveal, { attributes: true, attributeFilter: ['class'] });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fit);
      observer.disconnect();
      flips.disconnect();
    };
  }, [ready]);
  return matrixWrap;
}

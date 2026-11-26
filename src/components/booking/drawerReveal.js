import { EASE_DRAWER, prefersReducedMotion } from '@/lib/motion';

/**
 * The selected row's copy grows out of the row's own place into its full room beside the side panel, in step with the
 * panel's slide (the same moment, length and curve). `inset` is how much of the copy's far end starts hidden (it grows
 * toward the panel); `insideDrawer` when the copy is rendered in the panel, so the panel's slide is countered and the copy
 * stays where the row is. Returns the animation (cancel it on cleanup), or null under reduced motion / without a panel.
 */
export function revealBesideDrawer(preview, drawer, { inset, insideDrawer = false }) {
  if (!preview || !drawer || prefersReducedMotion()) return null;
  const slide = drawer.getAnimations().find((animation) => animation.animationName === 'slide');
  const hidden = Math.min(preview.offsetWidth / 2, inset);
  const shift = insideDrawer && slide ? drawer.offsetWidth : 0;
  const expansion = preview.animate([
    { transform: `translateX(-${shift}px)`, clipPath: `inset(8px ${hidden}px 8px 0 round 14px)` },
    { transform: 'translateX(0)', clipPath: 'inset(0 round 14px 0 0 14px)' },
  ], { duration: slide?.effect.getTiming().duration ?? 240, easing: EASE_DRAWER });
  if (slide?.startTime != null) expansion.startTime = slide.startTime;
  return expansion;
}


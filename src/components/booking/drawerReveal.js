import { EASE_DRAWER, prefersReducedMotion } from '@/lib/motion';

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

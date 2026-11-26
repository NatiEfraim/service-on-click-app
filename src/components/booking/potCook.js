import { EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';

/**
 * מזון בתוך היחידה (11): the pot. On a pressable category hover only lifts the lid (openPotLid, closed again on leave);
 * picking the category tosses the vegetables in one after another, the water splashes, and the lid closes (cookPot).
 * In a list row hover plays the whole sequence at once.
 */

const OPEN = 'translate(-9px, -12px) rotate(-38deg)';
const EASE_BACK = 'cubic-bezier(.34, 1.56, .64, 1)';
/** Marks the pot's own animations, so cancelling them leaves every other one alone. */
const KEY = 'pot-cook';

const part = (artwork, name) => artwork.querySelector(`[data-scene-part="${name}"]`);

/** Whether a picture is the pot. */
export const isPot = (artwork) => Boolean(artwork && part(artwork, 'pot-lid'));

function cancelPot(artwork) {
  for (const element of artwork.querySelectorAll('[data-scene-part]')) {
    for (const animation of element.getAnimations()) if (animation.id === KEY) animation.cancel();
  }
}

function run(element, frames, options) {
  if (!element) return null;
  const animation = element.animate(frames, options);
  animation.id = KEY;
  return animation;
}

/** Where the lid is drawn right now (mid-move too), read before its animation is cancelled. */
const lidNow = (lid) => {
  const transform = getComputedStyle(lid).transform;
  return transform === 'none' ? 'none' : transform;
};

/** Hover on a pressable category: the lid lifts open and stays open while the mouse is there. */
export function openPotLid(artwork) {
  if (!isPot(artwork) || prefersReducedMotion()) return;
  const lid = part(artwork, 'pot-lid');
  const from = lidNow(lid);
  cancelPot(artwork);
  run(lid, [{ transform: from }, { transform: OPEN }], { duration: 380, easing: EASE_OUT, fill: 'forwards' });
}

/** The mouse leaves without picking: the lid comes back down from where it is. */
export function closePotLid(artwork) {
  if (!isPot(artwork)) return;
  const lid = part(artwork, 'pot-lid');
  const from = lidNow(lid);
  cancelPot(artwork);
  if (prefersReducedMotion()) return;
  run(lid, [{ transform: from }, { transform: 'none' }], { duration: 300, easing: EASE_IN_OUT });
}

/**
 * The cooking: the lid opens (or stays open from hover), the vegetables are tossed in one after another, arcing over
 * the rim, the water splashes up in four drops, and the lid closes with a little overshoot.
 */
export function cookPot(artwork) {
  if (!isPot(artwork) || prefersReducedMotion()) return;
  const lid = part(artwork, 'pot-lid');
  const from = lidNow(lid);
  cancelPot(artwork);
  run(lid, [
    { transform: from, easing: EASE_OUT },
    { transform: OPEN, offset: 0.18 },
    { transform: OPEN, offset: 0.78, easing: EASE_BACK },
    { transform: 'none' },
  ], { duration: 1150 });
  for (const i of [0, 1, 2]) {
    run(part(artwork, `pot-ing-${i}`), [
      { opacity: 0, transform: `translate(${22 + i * 3}px, -6px) rotate(${80 + i * 30}deg)` },
      { opacity: 1, transform: 'translate(12px, -24px) rotate(40deg)', offset: 0.45 },
      { opacity: 1, transform: 'translateY(1px)', offset: 0.85 },
      { opacity: 0, transform: 'translateY(4px)' },
    ], { duration: 520, delay: 200 + i * 150, easing: 'cubic-bezier(.3, .6, .6, 1)' });
  }
  for (const i of [0, 1, 2, 3]) {
    const drop = part(artwork, `pot-drop-${i}`);
    run(drop, [
      { opacity: 0, transform: 'none' },
      { opacity: 1, offset: 0.2 },
      { opacity: 0, transform: `translate(${drop.dataset.x}px, ${drop.dataset.y}px) scale(.5)` },
    ], { duration: 420, delay: 600 + (i % 2) * 120, easing: EASE_OUT });
  }
}

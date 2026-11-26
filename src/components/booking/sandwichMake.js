import { EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';

/**
 * מזון מחוץ ליחידה (10): the sandwich. On a pressable category hover opens it (openSandwich): the top slice lifts up, the
 * bottom one drops a little, the fillings step out of the way; leaving closes it again. Picking the category fills it
 * (makeSandwich): cheese, lettuce and tomato drop in one after another, then the top slice comes down and the sandwich
 * squashes once.
 */

const EASE_BACK = 'cubic-bezier(.34, 1.56, .64, 1)';
const TOP_OPEN = 'translateY(-9px) rotate(-4deg)';
const BOTTOM_OPEN = 'translateY(2.5px)';
/** The fillings, bottom to top: cheese, lettuce, tomato. */
const FILLINGS = ['sw-layer-1', 'sw-layer-2', 'sw-layer-3'];
/** Marks the sandwich's own animations, so cancelling them leaves every other one alone. */
const KEY = 'sandwich-make';

const part = (artwork, name) => artwork.querySelector(`[data-scene-part="${name}"]`);

/** Whether a picture is the sandwich. */
export const isSandwich = (artwork) => Boolean(artwork && part(artwork, 'sw-all'));

/** Where a part is drawn right now (opacity and transform, mid-move too), read before its animation is cancelled. */
function now(element) {
  const style = getComputedStyle(element);
  return { opacity: style.opacity, transform: style.transform === 'none' ? 'none' : style.transform };
}

function cancelSandwich(artwork) {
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

/** Every moving part with where it is now, read at once (before anything is cancelled). */
function snapshot(artwork) {
  const names = ['sw-layer-0', ...FILLINGS, 'sw-layer-4', 'sw-all'];
  return new Map(names.map((name) => [name, now(part(artwork, name))]));
}

/** Hover on a pressable category: the two slices part (top up, bottom down) and the fillings step out; it stays open. */
export function openSandwich(artwork) {
  if (!isSandwich(artwork) || prefersReducedMotion()) return;
  const from = snapshot(artwork);
  cancelSandwich(artwork);
  const keep = { duration: 380, easing: EASE_OUT, fill: 'forwards' };
  run(part(artwork, 'sw-layer-4'), [from.get('sw-layer-4'), { opacity: 1, transform: TOP_OPEN }], keep);
  run(part(artwork, 'sw-layer-0'), [from.get('sw-layer-0'), { opacity: 1, transform: BOTTOM_OPEN }], keep);
  for (const name of FILLINGS) run(part(artwork, name), [from.get(name), { opacity: 0, transform: 'translateY(-3px)' }], { ...keep, duration: 220 });
}

/** The mouse leaves without picking: the sandwich closes back as it was, fillings and all. */
export function closeSandwich(artwork) {
  if (!isSandwich(artwork)) return;
  const from = snapshot(artwork);
  cancelSandwich(artwork);
  if (prefersReducedMotion()) return;
  const back = { duration: 300, easing: EASE_IN_OUT };
  for (const name of ['sw-layer-0', ...FILLINGS, 'sw-layer-4']) run(part(artwork, name), [from.get(name), { opacity: 1, transform: 'none' }], back);
}

/**
 * Picking the category: the sandwich opens (or stays open from hover), cheese, lettuce and tomato drop in one after
 * another, each landing with a little bounce, then the top slice comes down and the whole sandwich squashes once.
 */
export function makeSandwich(artwork) {
  if (!isSandwich(artwork) || prefersReducedMotion()) return;
  const from = snapshot(artwork);
  cancelSandwich(artwork);
  const STEP = 170;
  const FILLED_AT = 260 + FILLINGS.length * STEP + 220;
  const CLOSE_MS = 360;
  const TOTAL = FILLED_AT + CLOSE_MS;

  // the slices hold open while the fillings go in, then close
  run(part(artwork, 'sw-layer-0'), [
    from.get('sw-layer-0'),
    { opacity: 1, transform: BOTTOM_OPEN, offset: 0.12 },
    { opacity: 1, transform: BOTTOM_OPEN, offset: FILLED_AT / TOTAL, easing: EASE_OUT },
    { opacity: 1, transform: 'none' },
  ], { duration: TOTAL, easing: EASE_OUT });
  run(part(artwork, 'sw-layer-4'), [
    from.get('sw-layer-4'),
    { opacity: 1, transform: TOP_OPEN, offset: 0.12 },
    { opacity: 1, transform: TOP_OPEN, offset: FILLED_AT / TOTAL, easing: EASE_IN_OUT },
    { opacity: 1, transform: 'translateY(1px)', offset: (FILLED_AT + CLOSE_MS * 0.7) / TOTAL },
    { opacity: 1, transform: 'none' },
  ], { duration: TOTAL });

  // the fillings drop in from above, one after another
  FILLINGS.forEach((name, i) => {
    run(part(artwork, name), [
      { opacity: 0, transform: `translateY(-14px) rotate(${i % 2 ? 7 : -7}deg)` },
      { opacity: 1, offset: 0.3 },
      { opacity: 1, transform: 'translateY(1.2px)', offset: 0.72 },
      { opacity: 1, transform: 'none' },
    ], { duration: 380, delay: 260 + i * STEP, easing: EASE_BACK, fill: 'backwards' });
  });

  // closed: one squash
  run(part(artwork, 'sw-all'), [{ transform: 'none' }, { transform: 'scale(1.06, .9)', offset: 0.4 }, { transform: 'none' }], { duration: 260, delay: TOTAL - 40, easing: EASE_OUT });
}

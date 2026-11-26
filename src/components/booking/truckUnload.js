import { EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';

/**
 * הובלות (8): the truck's back door drops into a ramp and the boxes come out, stacking into a pyramid on the ground; a
 * In a list row hover plays the whole scene, which clears; on a pressable category
 * hover only opens the door (openTruckDoor), and picking it unloads the boxes, which stay until it is let go (clearTruck).
 */

const EASE_BACK = 'cubic-bezier(.34, 1.56, .64, 1)';
// a short ramp, so the stack at its foot stays inside the picture's frame
const RAMP = 'rotate(-101deg) scaleY(.35)';
/** Marks the unloading's own animations, so cancelling them leaves every other one alone. */
const KEY = 'truck-unload';

const parts = (artwork, name) => [...artwork.querySelectorAll(`[data-scene-part="${name}"]`)];
const part = (artwork, name) => artwork.querySelector(`[data-scene-part="${name}"]`);

/** Whether a picture is the truck that unloads. */
export const isUnloadingTruck = (artwork) => Boolean(artwork && part(artwork, 'door'));

/** Whether the truck is unloaded and kept that way (its category picked). */
export const isTruckUnloaded = (artwork) => artwork?.dataset.unloaded === 'true';

function cancelUnload(artwork) {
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

/**
 * Plays the unloading. `stay` false (hover): everything clears at the end. `stay` true (the category is picked): the
 * boxes, the ramp and the ground stay until clearTruck. Returns false for a picture that is not the truck.
 */
export function unloadTruck(artwork, { stay = false } = {}) {
  if (!isUnloadingTruck(artwork)) return false;
  // where the door is now (open from hover), read before the hover animation is cancelled, so it carries on from there
  const door = part(artwork, 'door');
  const doorNow = getComputedStyle(door).transform;
  cancelUnload(artwork);
  artwork.dataset.unloaded = stay ? 'true' : '';

  const boxes = parts(artwork, 'box');
  const fill = stay ? 'forwards' : 'none';

  // reduced motion: a picked category shows its stack at once (a short fade), with no path; hover shows nothing
  if (prefersReducedMotion()) {
    if (!stay) return true;
    for (const element of [...boxes, part(artwork, 'ground')]) run(element, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'forwards' });
    return true;
  }

  const TOTAL = 2700;

  // the door drops into a ramp (when picked, from wherever hover left it)
  run(door, stay
    ? [{ transform: doorNow === 'none' ? 'none' : doorNow }, { transform: RAMP }]
    : [{ transform: 'none' }, { transform: RAMP, offset: 0.16, easing: EASE_OUT }, { transform: RAMP, offset: 0.84, easing: EASE_IN_OUT }, { transform: 'none' }],
  { duration: stay ? 430 : TOTAL, easing: EASE_BACK, fill });

  // the ground line under the stack
  run(part(artwork, 'ground'), stay
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }],
  { duration: stay ? 300 : TOTAL, fill });

  // the boxes leave the cargo hold and stack into the pyramid, row after row
  boxes.forEach((box, i) => {
    const row = i > 4 ? 2 : i > 2 ? 1 : 0;
    const way = [
      [16 + i, -6 - row * 4, 0],
      [8, -6 - row * 3, -8],
      [2, -4 - row * 1.5, 6],
      [0, -2, 0],
    ];
    const move = 480;
    const hold = 1450 - i * 170;
    const total = stay ? move + 120 : move + hold + 260;
    const frames = way.map(([x, y, r], k) => ({
      opacity: k === 0 ? 0 : 1,
      transform: `translate(${x}px, ${y}px) rotate(${r}deg)`,
      offset: (k / (way.length - 1)) * (move / total) * 0.92,
    }));
    frames.push({ opacity: 1, transform: 'translateY(.6px) scale(1.06, .9)', offset: (move * 0.95) / total });
    frames.push({ opacity: 1, transform: 'none', offset: Math.min((move + 90) / total, 1) });
    if (stay) {
      if (frames.at(-1).offset < 1) frames.push({ opacity: 1, transform: 'none' });
    } else {
      frames.push({ opacity: 1, transform: 'none', offset: (move + hold) / total });
      frames.push({ opacity: 0, transform: 'translateY(-2px) scale(.9)' });
    }
    run(box, frames, { duration: total, delay: 380 + i * 170, easing: EASE_OUT, fill: stay ? 'both' : 'backwards' });
  });

  // the truck settles a little as each box leaves
  run(part(artwork, 'cargo'), [
    { transform: 'none' }, { transform: 'translateY(.4px)', offset: 0.3 }, { transform: 'none', offset: 0.6 }, { transform: 'none' },
  ], { duration: 1400, delay: 380, easing: EASE_IN_OUT });

  return true;
}

/** Hover on a pressable category: only the back door opens into the ramp (and stays open while the mouse is there). */
export function openTruckDoor(artwork) {
  if (!isUnloadingTruck(artwork) || isTruckUnloaded(artwork) || prefersReducedMotion()) return;
  const door = part(artwork, 'door');
  const now = getComputedStyle(door).transform;
  cancelUnload(artwork);
  run(door, [{ transform: now === 'none' ? 'none' : now }, { transform: RAMP }], { duration: 380, easing: EASE_BACK, fill: 'forwards' });
}

/** The mouse leaves a category that was not picked: the door closes again from where it is. */
export function closeTruckDoor(artwork) {
  if (!isUnloadingTruck(artwork) || isTruckUnloaded(artwork)) return;
  const door = part(artwork, 'door');
  const now = getComputedStyle(door).transform;
  cancelUnload(artwork);
  if (prefersReducedMotion()) return;
  run(door, [{ transform: now === 'none' ? 'none' : now }, { transform: 'none' }], { duration: 300, easing: EASE_IN_OUT });
}

/** The category is let go: the kept boxes and ground fade out (from wherever they are) and the door closes. */
export function clearTruck(artwork) {
  if (!isTruckUnloaded(artwork)) return;
  artwork.dataset.unloaded = '';
  const kept = [...parts(artwork, 'box'), part(artwork, 'ground')].filter(Boolean);
  const door = part(artwork, 'door');

  // carry on from where everything is now (the unloading may still be playing)
  const snap = (element) => {
    const style = getComputedStyle(element);
    return { opacity: style.opacity, transform: style.transform === 'none' ? 'none' : style.transform };
  };
  const from = new Map([...kept, door].map((element) => [element, snap(element)]));
  cancelUnload(artwork);

  if (prefersReducedMotion()) return;
  kept.forEach((element, i) => {
    const isBox = element.dataset.scenePart === 'box';
    run(element, [from.get(element), { opacity: 0, transform: isBox ? 'translateY(-2px) scale(.9)' : 'none' }],
      { duration: 320, delay: isBox ? (5 - i) * 35 : 0, easing: EASE_IN_OUT, fill: 'backwards' });
  });
  run(door, [from.get(door), { transform: 'none' }], { duration: 380, delay: 220, easing: EASE_IN_OUT, fill: 'backwards' });
}

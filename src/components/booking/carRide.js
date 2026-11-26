import { EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';

/**
 * רכב שיתופי (1): three passengers get into the car. On a pressable category hover seats the first one (enterCar) and
 * leaving lets them out again (leaveCar); picking the category seats the other two, the car dips under each and its
 * lights flash, and all three stay in until the category is let go (clearCar). Anywhere else (a row, a tile) hover
 * seats all three and leaving clears them.
 */

const EASE_BACK = 'cubic-bezier(.34, 1.56, .64, 1)';
/** Marks the ride's own animations, so cancelling them leaves every other one alone. */
const KEY = 'car-ride';
const OUT = { opacity: 0, transform: 'translateY(5px) scale(.85)' };
const IN = { opacity: 1, transform: 'none' };

const parts = (artwork, name) => [...artwork.querySelectorAll(`[data-scene-part="${name}"]`)];
const part = (artwork, name) => artwork.querySelector(`[data-scene-part="${name}"]`);

/** Whether a picture is the car the passengers get into. */
export const isCarRide = (artwork) => Boolean(artwork && part(artwork, 'ride-car'));

function run(element, frames, options) {
  if (!element) return null;
  const animation = element.animate(frames, options);
  animation.id = KEY;
  return animation;
}

/** Cancels this element's ride animations, after reading where it stands now (so the next move carries on from there). */
function settle(element) {
  const { opacity, transform } = getComputedStyle(element);
  for (const animation of element.getAnimations()) if (animation.id === KEY) animation.cancel();
  return { opacity: Number(opacity), transform: transform === 'none' ? 'none' : transform };
}

const seated = (person) => person.dataset.seated === 'true';

/** One passenger gets in (from wherever they are now) and stays, the car dipping a little as they sit. */
function seat(artwork, person, delay, dip) {
  if (seated(person)) return;
  person.dataset.seated = 'true';
  const from = settle(person);
  if (prefersReducedMotion()) {
    run(person, [IN, IN], { duration: 1, fill: 'forwards' });
    return;
  }
  run(person, [from, IN], { duration: 420, delay, easing: EASE_BACK, fill: 'forwards' });
  run(part(artwork, 'ride-car'), [{ transform: 'none' }, { transform: `translateY(${dip}px)`, offset: 0.45 }, { transform: 'none' }], {
    duration: 380,
    delay: delay + 180,
    easing: EASE_IN_OUT,
  });
}

/** One passenger gets out (from wherever they are now). */
function unseat(person) {
  if (!seated(person) && person.getAnimations().every((animation) => animation.id !== KEY)) return;
  person.dataset.seated = '';
  const from = settle(person);
  run(person, [from, OUT], { duration: prefersReducedMotion() ? 1 : 240, easing: EASE_OUT, fill: 'forwards' });
}

/** The headlights flash twice: the ride is ready. */
function flashLights(artwork, delay) {
  if (prefersReducedMotion()) return;
  for (const light of parts(artwork, 'ride-light')) {
    run(light, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 700, delay });
  }
}

/** Hover on a pressable category: the first passenger gets in. */
export function enterCar(artwork) {
  if (!isCarRide(artwork)) return;
  seat(artwork, parts(artwork, 'ride-person')[0], 0, 1);
}

/** Leaving a category that is not picked: whoever got in on hover gets out. */
export function leaveCar(artwork) {
  if (!isCarRide(artwork)) return;
  parts(artwork, 'ride-person').forEach(unseat);
}

/** Picking the category: the other passengers get in one after another, the lights flash, and all of them stay. */
export function pickCar(artwork) {
  if (!isCarRide(artwork)) return;
  const people = parts(artwork, 'ride-person');
  let delay = 0;
  people.forEach((person, i) => {
    if (seated(person)) return;
    seat(artwork, person, delay, 1 + i * 0.5);
    delay += 300;
  });
  flashLights(artwork, delay + 250);
}

/** Letting the category go (another one picked): everyone gets out. */
export function clearCar(artwork) {
  leaveCar(artwork);
}

/** A category that is already picked when it appears: everyone is in at once, no motion. */
export function mountCar(artwork) {
  if (!isCarRide(artwork)) return;
  for (const person of parts(artwork, 'ride-person')) {
    person.dataset.seated = 'true';
    settle(person);
    run(person, [IN, IN], { duration: 1, fill: 'forwards' });
  }
}

/** A row or tile (not a pressable category): hover seats all three, leaving clears them. */
export function fillCar(artwork) {
  pickCar(artwork);
}

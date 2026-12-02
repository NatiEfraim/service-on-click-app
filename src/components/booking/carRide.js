import { EASE_BACK, EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';
import { sceneAnimator, scenePart, sceneParts } from './sceneKit';

const KEY = 'car-ride';
const { run } = sceneAnimator(KEY);
const part = scenePart;
const parts = sceneParts;
const OUT = { opacity: 0, transform: 'translateY(5px) scale(.85)' };
const IN = { opacity: 1, transform: 'none' };

export const isCarRide = (artwork) => Boolean(artwork && part(artwork, 'ride-car'));

function settle(element) {
  const { opacity, transform } = getComputedStyle(element);
  for (const animation of element.getAnimations()) if (animation.id === KEY) animation.cancel();
  return { opacity: Number(opacity), transform: transform === 'none' ? 'none' : transform };
}

const seated = (person) => person.dataset.seated === 'true';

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

function unseat(person) {
  if (!seated(person) && person.getAnimations().every((animation) => animation.id !== KEY)) return;
  person.dataset.seated = '';
  const from = settle(person);
  run(person, [from, OUT], { duration: prefersReducedMotion() ? 1 : 240, easing: EASE_OUT, fill: 'forwards' });
}

function flashLights(artwork, delay) {
  if (prefersReducedMotion()) return;
  for (const light of parts(artwork, 'ride-light')) {
    run(light, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 700, delay });
  }
}

export function enterCar(artwork) {
  if (!isCarRide(artwork)) return;
  seat(artwork, parts(artwork, 'ride-person')[0], 0, 1);
}

export function leaveCar(artwork) {
  if (!isCarRide(artwork)) return;
  parts(artwork, 'ride-person').forEach(unseat);
}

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

export function clearCar(artwork) {
  leaveCar(artwork);
}

export function mountCar(artwork) {
  if (!isCarRide(artwork)) return;
  for (const person of parts(artwork, 'ride-person')) {
    person.dataset.seated = 'true';
    settle(person);
    run(person, [IN, IN], { duration: 1, fill: 'forwards' });
  }
}

export function fillCar(artwork) {
  pickCar(artwork);
}

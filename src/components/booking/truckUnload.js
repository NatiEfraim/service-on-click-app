import { EASE_BACK, EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';
import { poseNow, sceneAnimator, scenePart, sceneParts, transformNow } from './sceneKit';

const RAMP = 'rotate(-101deg) scaleY(.35)';
const KEY = 'truck-unload';
const { run, cancel: cancelUnload } = sceneAnimator(KEY);
const part = scenePart;
const parts = sceneParts;

export const isUnloadingTruck = (artwork) => Boolean(artwork && part(artwork, 'door'));

export const isTruckUnloaded = (artwork) => artwork?.dataset.unloaded === 'true';

export function unloadTruck(artwork, { stay = false } = {}) {
  if (!isUnloadingTruck(artwork)) return false;
  const door = part(artwork, 'door');
  const doorNow = transformNow(door);
  cancelUnload(artwork);
  artwork.dataset.unloaded = stay ? 'true' : '';

  const boxes = parts(artwork, 'box');
  const fill = stay ? 'forwards' : 'none';

  if (prefersReducedMotion()) {
    if (!stay) return true;
    for (const element of [...boxes, part(artwork, 'ground')]) run(element, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'forwards' });
    return true;
  }

  const TOTAL = 2700;

  run(door, stay
    ? [{ transform: doorNow }, { transform: RAMP }]
    : [{ transform: 'none' }, { transform: RAMP, offset: 0.16, easing: EASE_OUT }, { transform: RAMP, offset: 0.84, easing: EASE_IN_OUT }, { transform: 'none' }],
  { duration: stay ? 430 : TOTAL, easing: EASE_BACK, fill });

  run(part(artwork, 'ground'), stay
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }],
  { duration: stay ? 300 : TOTAL, fill });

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

  run(part(artwork, 'cargo'), [
    { transform: 'none' }, { transform: 'translateY(.4px)', offset: 0.3 }, { transform: 'none', offset: 0.6 }, { transform: 'none' },
  ], { duration: 1400, delay: 380, easing: EASE_IN_OUT });

  return true;
}

export function openTruckDoor(artwork) {
  if (!isUnloadingTruck(artwork) || isTruckUnloaded(artwork) || prefersReducedMotion()) return;
  const door = part(artwork, 'door');
  const now = transformNow(door);
  cancelUnload(artwork);
  run(door, [{ transform: now }, { transform: RAMP }], { duration: 380, easing: EASE_BACK, fill: 'forwards' });
}

export function closeTruckDoor(artwork) {
  if (!isUnloadingTruck(artwork) || isTruckUnloaded(artwork)) return;
  const door = part(artwork, 'door');
  const now = transformNow(door);
  cancelUnload(artwork);
  if (prefersReducedMotion()) return;
  run(door, [{ transform: now }, { transform: 'none' }], { duration: 300, easing: EASE_IN_OUT });
}

export function clearTruck(artwork) {
  if (!isTruckUnloaded(artwork)) return;
  artwork.dataset.unloaded = '';
  const kept = [...parts(artwork, 'box'), part(artwork, 'ground')].filter(Boolean);
  const door = part(artwork, 'door');

  const from = new Map([...kept, door].map((element) => [element, poseNow(element)]));
  cancelUnload(artwork);

  if (prefersReducedMotion()) return;
  kept.forEach((element, i) => {
    const isBox = element.dataset.scenePart === 'box';
    run(element, [from.get(element), { opacity: 0, transform: isBox ? 'translateY(-2px) scale(.9)' : 'none' }],
      { duration: 320, delay: isBox ? (5 - i) * 35 : 0, easing: EASE_IN_OUT, fill: 'backwards' });
  });
  run(door, [from.get(door), { transform: 'none' }], { duration: 380, delay: 220, easing: EASE_IN_OUT, fill: 'backwards' });
}

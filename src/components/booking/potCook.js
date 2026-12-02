import { EASE_BACK, EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';
import { sceneAnimator, scenePart, transformNow } from './sceneKit';

const OPEN = 'translate(-9px, -12px) rotate(-38deg)';
const KEY = 'pot-cook';
const { run, cancel: cancelPot } = sceneAnimator(KEY);
const part = scenePart;

export const isPot = (artwork) => Boolean(artwork && part(artwork, 'pot-lid'));

export function openPotLid(artwork) {
  if (!isPot(artwork) || prefersReducedMotion()) return;
  const lid = part(artwork, 'pot-lid');
  const from = transformNow(lid);
  cancelPot(artwork);
  run(lid, [{ transform: from }, { transform: OPEN }], { duration: 380, easing: EASE_OUT, fill: 'forwards' });
}

export function closePotLid(artwork) {
  if (!isPot(artwork)) return;
  const lid = part(artwork, 'pot-lid');
  const from = transformNow(lid);
  cancelPot(artwork);
  if (prefersReducedMotion()) return;
  run(lid, [{ transform: from }, { transform: 'none' }], { duration: 300, easing: EASE_IN_OUT });
}

export function cookPot(artwork) {
  if (!isPot(artwork) || prefersReducedMotion()) return;
  const lid = part(artwork, 'pot-lid');
  const from = transformNow(lid);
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

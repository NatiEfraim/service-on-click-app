import { EASE_BACK, EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';
import { poseNow, sceneAnimator, scenePart, sceneParts } from './sceneKit';

const KEY = 'network-folder';
const { run } = sceneAnimator(KEY);

const OPEN = 'skewX(-8deg) scaleY(.86)';
const PAPER_OUT = { opacity: 0, transform: 'translateY(8px) scale(.7)' };
const PAPER_UP = ['translateY(-6px) rotate(-12deg)', 'translateY(-9px)', 'translateY(-6px) rotate(12deg)'];

export const isNetworkFolder = (artwork) => Boolean(artwork && scenePart(artwork, 'nf-front'));

function stop(element) {
  const from = poseNow(element);
  for (const animation of element.getAnimations()) if (animation.id === KEY) animation.cancel();
  return from;
}

function move(element, to, options) {
  if (!element) return;
  const from = stop(element);
  run(element, [from, to], { fill: 'forwards', ...options, duration: prefersReducedMotion() ? 1 : options.duration });
}

const lid = (artwork, open) => move(scenePart(artwork, 'nf-front'), { transform: open ? OPEN : 'none' }, { duration: 420, easing: EASE_BACK });

function raise(paper, i, delay) {
  if (paper.dataset.up === 'true') return;
  paper.dataset.up = 'true';
  move(paper, { opacity: 1, transform: PAPER_UP[i] }, { duration: 450, delay, easing: EASE_BACK });
}

function lower(paper) {
  paper.dataset.up = '';
  move(paper, PAPER_OUT, { duration: 240, easing: EASE_OUT });
}

function signal(artwork, on, delay = 0) {
  const wifi = scenePart(artwork, 'nf-wifi');
  move(wifi, on ? { opacity: 1, transform: 'none' } : { opacity: 0, transform: 'scale(.4)' }, { duration: on ? 400 : 200, delay, easing: on ? EASE_BACK : EASE_OUT });
  sceneParts(artwork, 'nf-wave').forEach((wave, i) => {
    stop(wave);
    if (on && !prefersReducedMotion()) {
      run(wave, [{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }], { duration: 1400, delay: delay + 600 + i * 200, iterations: Infinity, easing: EASE_IN_OUT });
    }
  });
}

export function openFolder(artwork) {
  if (!isNetworkFolder(artwork)) return;
  lid(artwork, true);
  raise(sceneParts(artwork, 'nf-paper')[0], 0, 0);
}

export function closeFolder(artwork) {
  if (!isNetworkFolder(artwork)) return;
  lid(artwork, false);
  sceneParts(artwork, 'nf-paper').forEach(lower);
  signal(artwork, false);
}

export function pickFolder(artwork) {
  if (!isNetworkFolder(artwork)) return;
  lid(artwork, true);
  let delay = 0;
  sceneParts(artwork, 'nf-paper').forEach((paper, i) => {
    if (paper.dataset.up === 'true') return;
    raise(paper, i, delay);
    delay += 120;
  });
  if (!prefersReducedMotion()) {
    const back = scenePart(artwork, 'nf-back');
    stop(back);
    run(back, [{ transform: 'none' }, { transform: 'scale(1.08, .9)', offset: 0.3 }, { transform: 'scale(.96, 1.05)', offset: 0.6 }, { transform: 'none' }], { duration: 500, easing: EASE_BACK });
  }
  signal(artwork, true, 350);
}

export function mountFolder(artwork) {
  if (!isNetworkFolder(artwork)) return;
  const reducedRun = (element, to) => {
    stop(element);
    run(element, [to, to], { duration: 1, fill: 'forwards' });
  };
  reducedRun(scenePart(artwork, 'nf-front'), { transform: OPEN });
  sceneParts(artwork, 'nf-paper').forEach((paper, i) => {
    paper.dataset.up = 'true';
    reducedRun(paper, { opacity: 1, transform: PAPER_UP[i] });
  });
  reducedRun(scenePart(artwork, 'nf-wifi'), { opacity: 1, transform: 'none' });
  signal(artwork, true, -600);
}

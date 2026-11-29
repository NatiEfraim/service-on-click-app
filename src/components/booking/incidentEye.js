import { EASE_IN_OUT, prefersReducedMotion } from '@/lib/motion';

/**
 * The security incident (an eye) on a pressable category: it glances around while the mouse is on the category, and
 * the picked category's eye turns like a coin into a flashing alarm light (CategoryArtwork wires it to the control).
 */

/** Where the pupil can look (px from the middle): sideways further than up / down, so it stays inside the eye. */
const GLANCES = [[4, 0], [-4, 0], [0, -2.5], [0, 2.5], [3, -2], [-3, -2], [3, 2], [-3, 2]];
/** A glance: the move to a spot and the pause there (ms). */
const GLANCE_MOVE_MS = 420;
const GLANCE_HOLD_MS = 320;

/** The pupil's glancing per picture, while the mouse is on it: the glance playing and the spot it looked at last. */
const glancing = new WeakMap();

/** Where the pupil is drawn right now (mid-move too), as a transform string. */
const pupilNow = (pupil) => getComputedStyle(pupil).transform;

/** The security incident's eye starts looking around: one random spot after another (never the same twice), until it stops. */
export function startIncidentGlance(svg) {
  if (prefersReducedMotion()) return;
  const pupil = svg.querySelector('[data-scene-part="incident-pupil"]');
  if (!pupil || glancing.has(svg)) return;
  const state = { animation: null, last: null };
  glancing.set(svg, state);
  const next = () => {
    if (glancing.get(svg) !== state) return;
    let spot;
    do spot = GLANCES[Math.floor(Math.random() * GLANCES.length)];
    while (spot === state.last);
    state.last = spot;
    const to = `translate(${spot[0]}px, ${spot[1]}px)`;
    const total = GLANCE_MOVE_MS + GLANCE_HOLD_MS;
    // from wherever it is to the spot, then it rests there a moment (the glance before it is read, then let go)
    const from = pupilNow(pupil);
    state.animation?.cancel();
    state.animation = pupil.animate(
      [{ transform: from, easing: EASE_IN_OUT }, { transform: to, offset: GLANCE_MOVE_MS / total }, { transform: to }],
      { duration: total, fill: 'forwards' },
    );
    state.animation.onfinish = next;
  };
  next();
}

/** The eye stops looking around: the pupil glides back to the middle from where it is (`animated` false: at once). */
export function stopIncidentGlance(svg, animated = true) {
  const state = glancing.get(svg);
  if (!state) return;
  glancing.delete(svg);
  const pupil = svg.querySelector('[data-scene-part="incident-pupil"]');
  if (!pupil) return;
  const from = pupilNow(pupil);
  state.animation?.cancel();
  if (!animated) return;
  pupil.animate([{ transform: from }, { transform: 'none' }], { duration: GLANCE_MOVE_MS, easing: EASE_IN_OUT });
}

/**
 * Shows the security incident as the alarm (`alarm` true) or the eye, and keeps it: turned like a coin when `animated`
 * (the eye squeezes to its edge, the other face opens out; the alarm flashes once as it arrives), at once otherwise.
 */
export function setIncidentAlarm(svg, alarm, animated) {
  const part = (name) => svg.querySelector(`[data-scene-part="${name}"]`);
  const coin = part('incident-coin');
  const eye = part('incident-eye');
  const light = part('incident-alarm');
  if (!coin || !eye || !light) return;
  for (const animation of coin.getAnimations()) animation.cancel();
  const show = () => {
    eye.style.opacity = alarm ? '0' : '1';
    light.style.opacity = alarm ? '1' : '0';
  };
  if (!animated || prefersReducedMotion()) {
    show();
    return;
  }
  const close = coin.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 170, easing: 'ease-in' });
  close.onfinish = () => {
    show();
    coin.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 220, easing: 'ease-out' });
    const rays = part('incident-rays');
    if (alarm && rays) rays.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0, offset: 0.6 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 700, delay: 120 });
  };
}

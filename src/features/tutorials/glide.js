/*
 * The tour's motion, as plain functions: a point (or box) that glides from where it is on screen to a target that may
 * itself be moving. What is left of the way is kept as an offset from the target and eased to zero, so the glide can be
 * redirected at any moment from the position on screen, and once it ends the point sits exactly on the target.
 */

/** A CSS "cubic-bezier(x1, y1, x2, y2)" as a function of 0..1. */
export function bezier(css) {
  const [x1, y1, x2, y2] = css.match(/-?[\d.]+/g).map(Number);
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let i = 0; i < 24; i += 1) {
      const middle = (low + high) / 2;
      if (at(x1, x2, middle) < x) low = middle;
      else high = middle;
    }
    return at(y1, y2, (low + high) / 2);
  };
}

/** One gliding set of numbers (e.g. { x, y, h }). retarget: a new way starts, from what is on screen now. */
export function createGlide({ duration, ease }) {
  let at = null;
  let offset = null;
  let started = 0;
  return {
    get at() {
      return at;
    },
    get moving() {
      return offset !== null;
    },
    retarget(target, now, instant = false) {
      offset = at && !instant ? Object.fromEntries(Object.keys(target).map((key) => [key, at[key] - target[key]])) : null;
      started = now;
    },
    step(target, now) {
      const left = offset ? 1 - ease((now - started) / duration) : 0;
      if (left <= 0) offset = null;
      at = offset ? Object.fromEntries(Object.keys(target).map((key) => [key, target[key] + offset[key] * left])) : { ...target };
      return at;
    },
  };
}

/**
 * The shared tools of the category pictures that play in steps (truckUnload, potCook, sandwichMake, carRide): finding
 * a picture's parts by their `data-scene-part`, and running / cancelling one scene's own animations by a key, so
 * cancelling them leaves every other animation on the picture alone.
 */

/** One part of a picture by its `data-scene-part`. */
export const scenePart = (artwork, name) => artwork.querySelector(`[data-scene-part="${name}"]`);

/** Every part of a picture with that `data-scene-part`. */
export const sceneParts = (artwork, name) => [...artwork.querySelectorAll(`[data-scene-part="${name}"]`)];

/** Where an element is drawn right now (mid-move too) as a transform; read it before cancelling its animation. */
export function transformNow(element) {
  const transform = getComputedStyle(element).transform;
  return transform === 'none' ? 'none' : transform;
}

/** An element's opacity and transform right now, as a keyframe to carry on from. */
export function poseNow(element) {
  return { opacity: getComputedStyle(element).opacity, transform: transformNow(element) };
}

/**
 * `run` plays an animation marked with `key` (a missing element is skipped); `cancel` stops every animation with that
 * key on the picture's parts.
 */
export function sceneAnimator(key) {
  const run = (element, frames, options) => {
    if (!element) return null;
    const animation = element.animate(frames, options);
    animation.id = key;
    return animation;
  };
  const cancel = (artwork) => {
    for (const element of artwork.querySelectorAll('[data-scene-part]')) {
      for (const animation of element.getAnimations()) if (animation.id === key) animation.cancel();
    }
  };
  return { run, cancel };
}

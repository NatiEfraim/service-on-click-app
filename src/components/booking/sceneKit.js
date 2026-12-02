export const scenePart = (artwork, name) => artwork.querySelector(`[data-scene-part="${name}"]`);

export const sceneParts = (artwork, name) => [...artwork.querySelectorAll(`[data-scene-part="${name}"]`)];

export function transformNow(element) {
  const transform = getComputedStyle(element).transform;
  return transform === 'none' ? 'none' : transform;
}

export function poseNow(element) {
  return { opacity: getComputedStyle(element).opacity, transform: transformNow(element) };
}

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

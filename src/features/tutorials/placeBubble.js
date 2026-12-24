export const PAD = 8;
export const EDGE = 12;
export const GAP = PAD + 12;

const clamp = (value, max) => Math.min(Math.max(EDGE, value), Math.max(EDGE, max - EDGE));

/** The sides of the target the whole bubble fits on, the preferred first. */
export function sidesWithRoom(box, size, view) {
  const sides = [];
  if (box.bottom + GAP + size.h <= view.h - EDGE) sides.push('under');
  if (box.top - GAP - size.h >= EDGE) sides.push('above');
  const right = view.w - box.right - GAP - size.w >= EDGE;
  const left = box.left - GAP - size.w >= EDGE;
  if (right && left) sides.push(...(box.left >= view.w - box.right ? ['left', 'right'] : ['right', 'left']));
  else if (right) sides.push('right');
  else if (left) sides.push('left');
  return sides;
}

/**
 * Where the bubble goes: under the target, else above it, else beside it; always inside the window. `keep` is the side
 * it is on now: it stays there while it fits, so a small change in the page never flips it to the other side.
 */
export function placeBubble(box, size, view, keep = null) {
  if (!box) return { top: clamp((view.h - size.h) / 2, view.h - size.h), left: clamp((view.w - size.w) / 2, view.w - size.w), side: null };
  const sides = sidesWithRoom(box, size, view);
  // no room anywhere: over the target, at the side with more space around it
  const side = sides.includes(keep) ? keep : (sides[0] ?? (keep === 'left' || keep === 'right' ? keep : box.left >= view.w - box.right ? 'left' : 'right'));
  const left = clamp(box.left + box.width / 2 - size.w / 2, view.w - size.w);
  if (side === 'under') return { top: clamp(box.bottom + GAP, view.h - size.h), left, side };
  if (side === 'above') return { top: clamp(box.top - GAP - size.h, view.h - size.h), left, side };
  const top = clamp(box.top + box.height / 2 - size.h / 2, view.h - size.h);
  return { top, left: clamp(side === 'left' ? box.left - GAP - size.w : box.right + GAP, view.w - size.w), side };
}

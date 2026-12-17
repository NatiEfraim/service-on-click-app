export const PAD = 8;
const EDGE = 12;
const GAP = PAD + 12;

/** Where the bubble goes: under the target, else above it, else beside it; always inside the window. */
export function placeBubble(box, size, view) {
  const clamp = (value, max) => Math.min(Math.max(EDGE, value), Math.max(EDGE, max - EDGE));
  if (!box) return { top: clamp((view.h - size.h) / 2, view.h - size.h), left: clamp((view.w - size.w) / 2, view.w - size.w) };
  const left = clamp(box.left + box.width / 2 - size.w / 2, view.w - size.w);
  if (box.bottom + GAP + size.h <= view.h - EDGE) return { top: box.bottom + GAP, left };
  if (box.top - GAP - size.h >= EDGE) return { top: box.top - GAP - size.h, left };
  const top = clamp(box.top + box.height / 2 - size.h / 2, view.h - size.h);
  const roomLeft = box.left - GAP;
  const roomRight = view.w - box.right - GAP;
  return { top, left: roomLeft >= roomRight ? clamp(box.left - GAP - size.w, view.w - size.w) : clamp(box.right + GAP, view.w - size.w) };
}


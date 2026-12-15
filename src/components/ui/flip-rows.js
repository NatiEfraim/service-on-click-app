/*
 * Pure part of the sort glide (useFlipRows). A row moves from its old top to its new top; the offset to start from
 * is old - new. Rows far outside the visible box are not animated (they snap), and the start offset is capped so a
 * row coming from far away slides in from just past the edge instead of racing across the whole table.
 * view: { top, bottom } of the visible box. margin: extra room around it that still counts as visible.
 */
export function flipOffset(oldTop, newTop, height, view, margin = 0) {
  const delta = oldTop - newTop;
  if (!delta || Math.abs(delta) < 0.5) return 0;
  const lo = view.top - margin;
  const hi = view.bottom + margin;
  const seenBefore = oldTop + height > lo && oldTop < hi;
  const seenAfter = newTop + height > lo && newTop < hi;
  if (!seenBefore && !seenAfter) return 0;
  const cap = Math.max(view.bottom - view.top, height);
  return Math.max(-cap, Math.min(cap, delta));
}

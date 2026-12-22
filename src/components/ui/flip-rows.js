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

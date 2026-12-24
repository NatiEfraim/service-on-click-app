import { EDGE, GAP, PAD, sidesWithRoom } from './placeBubble';

/*
 * How far to scroll for a target to be seen whole, with room for the bubble; as little as possible, and not at all when
 * it already is. Plain numbers in, plain numbers out (useTourStage.js reads them from the page and does the scrolling).
 */
const MARGIN = PAD + 4;

export const shiftBox = (box, by) => (by ? { ...box, top: box.top - by, bottom: box.bottom - by } : box);

/** Whether enough of the target is seen to spotlight it: whole, or at least `enough` px of it. */
export function inSight(box, scrollers, view, enough = 48) {
  const top = Math.max(box.top, 0, ...scrollers.map((scroller) => scroller.top));
  const bottom = Math.min(box.bottom, view.h, ...scrollers.map((scroller) => scroller.bottom));
  return bottom - top >= Math.min(box.bottom - box.top - 1, enough);
}

/** The part of the box its scrollers show (a long list is spotlit where it is visible, not where it would continue). */
export function clipBox(box, clips) {
  let { top, bottom, left, right } = box;
  for (const clip of clips) {
    top = Math.max(top, clip.top);
    bottom = Math.min(bottom, clip.bottom);
    left = Math.max(left, clip.left ?? left);
    right = Math.min(right, clip.right ?? right);
  }
  if (bottom - top < 1 || right - left < 1) return box;
  return { ...box, top, bottom, left, right, width: right - left, height: bottom - top };
}

/** The least scroll that brings top..bottom into the region; one taller than it shows its nearest end. */
export function deltaInto(box, region) {
  if (box.bottom - box.top > region.bottom - region.top) {
    if (box.top > region.top) return box.top - region.top;
    if (box.bottom < region.bottom) return box.bottom - region.bottom;
    return 0;
  }
  if (box.top < region.top) return box.top - region.top;
  if (box.bottom > region.bottom) return box.bottom - region.bottom;
  return 0;
}

const within = (delta, scroller, done = 0) => Math.min(Math.max(delta, -(scroller.at + done)), scroller.max - scroller.at - done);

/**
 * scrollers: innermost first, { top, bottom: the area it shows; at, max: its scroll }. view: the free window ({ w, h },
 * without the demo banner). Returns how much to scroll each one by.
 */
export function scrollPlan({ box, scrollers, size, view }) {
  const deltas = scrollers.map(() => 0);
  let now = box;
  const region = (scroller) => ({ top: scroller.top + MARGIN, bottom: Math.min(scroller.bottom, view.h) - MARGIN });
  // where scroller i is once those around it have scrolled
  const seen = () => clipBox(now, scrollers.filter((scroller) => !scroller.page).map((scroller) => {
    const moved = deltas.slice(scrollers.indexOf(scroller) + 1).reduce((sum, delta) => sum + delta, 0);
    return { top: scroller.top - moved, bottom: scroller.bottom - moved };
  }));
  scrollers.forEach((scroller, index) => {
    const delta = within(deltaInto(index ? seen() : now, region(scroller)), scroller);
    deltas[index] = delta;
    now = shiftBox(now, delta);
  });
  for (let index = scrollers.length - 1; index >= 0 && !sidesWithRoom(seen(), size, view).length; index -= 1) {
    const scroller = scrollers[index];
    const { top, bottom } = region(scroller);
    const target = seen();
    const under = target.bottom + GAP + size.h + EDGE - view.h;
    const above = target.top - GAP - size.h - EDGE;
    const options = [];
    if (target.top - under >= top) options.push(under);
    if (target.bottom - above <= bottom) options.push(above);
    const delta = options.filter((option) => Math.abs(within(option, scroller, deltas[index]) - option) < 0.5).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    if (delta === undefined) continue;
    deltas[index] += delta;
    now = shiftBox(now, delta);
  }
  return deltas.map((delta) => (Math.abs(delta) < 1 ? 0 : delta));
}

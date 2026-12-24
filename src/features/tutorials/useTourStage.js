'use client';

import { useLayoutEffect, useRef } from 'react';
import { naturalHeight } from '@/components/ui/SmoothSize';
import { FOCUSABLE } from '@/components/ui/overlay';
import { EASE_DRAWER, prefersReducedMotion } from '@/lib/motion';
import { bezier, createGlide } from './glide';
import { EDGE, PAD, placeBubble } from './placeBubble';
import { findTarget, openerOf, pageReady, tourAction } from './reconcile';
import { clipBox, deltaInto, inSight, scrollPlan, shiftBox } from './scrollPlan';
import { targetSelector } from './tutorials';
import { interactive, tourButton } from './useTourInput';

const GLIDE = { duration: 320, ease: bezier(EASE_DRAWER) }; // the whole move: spotlight, bubble, its height and the scroll
const BANNER_H = 64; // the demo banner at the bottom, with its margin
const GRACE_MS = 400; // a wait shorter than this is not mentioned
const FIRST_GRACE_MS = 1200; // the same before the bubble first shows: it appears at the target rather than fly to it
const MISSING_MS = 6500; // "not found"; longer than the undo toast plus the write and the refetch after it
const LOST_MS = 3000; // a step inside something an earlier click opened: after this, back to that click
const GONE_MS = 900; // the same, when the step was already shown and what it works in went away
const PAGE_MS = 2500; // the most to wait for the step's own page before taking the target as it is
const SETTLE_MS = 60; // the most to wait for a target whose place on the page keeps changing
const SLOW_MS = 200; // how often a page at rest is looked at
const QUIET_FRAMES = 20;
const JUMP_PX = 32; // a target that moved more than this at once, not by scrolling, is glided to
const SCROLL_REST_MS = 180; // no scrolling for this long: the user's own scroll is over
const SMALL_SCROLL_PX = 120; // a scroll of the user up to this far, on the way to a target, does not call the way off
const REPLANS = 3; // the most times a target out of view is scrolled to again, until it is seen
const NATIVE = 'button, a[href], input, select, textarea, [tabindex]';

const same = (a, b, by = 0.5) => Math.abs(a.top - b.top) < by && Math.abs(a.left - b.left) < by && Math.abs(a.width - b.width) < by && Math.abs(a.height - b.height) < by;
const rectOf = (node) => {
  const { top, left, right, bottom, width, height } = node.getBoundingClientRect();
  return { top, left, right, bottom, width, height };
};

/** It is carried by something on its way in (a drawer sliding, a dialog opening, a fold unfolding): the glide joins it, nothing waits. */
function carried(target) {
  const carries = ['transform', 'translate', 'scale', 'height', 'gridTemplateRows'];
  for (let node = target; node && node !== document.body; node = node.parentElement) {
    if (node.getAnimations?.().some((animation) => animation.playState === 'running' && animation.effect?.getKeyframes?.().some((frame) => carries.some((name) => name in frame)))) return true;
  }
  return false;
}

/** What scrolls the target, innermost first; the page itself last, unless the target sits in something fixed. */
function scrollersOf(target) {
  const list = [];
  for (let node = target.parentElement; node && node !== document.body; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (/auto|scroll/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) list.push({ node });
    if (style.position === 'fixed') return list;
  }
  list.push({ node: document.scrollingElement, page: true });
  return list;
}

/** A scroller's shown area, without its own sticky header and footer (a dialog's), unless the target is in one of them. */
function scrollerBox({ node, page }, target, view) {
  const max = Math.max(0, node.scrollHeight - node.clientHeight);
  if (page) {
    const bar = document.querySelector('.topbar');
    return { page, top: bar && !bar.contains(target) ? Math.max(0, bar.getBoundingClientRect().bottom) : 0, bottom: view.full, at: node.scrollTop, max };
  }
  const rect = node.getBoundingClientRect();
  let top = rect.top + node.clientTop;
  let bottom = top + node.clientHeight;
  for (const part of node.querySelectorAll(':scope > header, :scope > footer')) {
    if (part.contains(target) || getComputedStyle(part).position !== 'sticky') continue;
    if (part.tagName === 'HEADER') top += part.offsetHeight;
    else bottom -= part.offsetHeight;
  }
  return { top, bottom, left: rect.left, right: rect.right, at: node.scrollTop, max };
}

/** Scrolls sideways what the target is cut by (a wide table), and nothing up or down: that is the glide's part. */
function scrollSideways(target, view) {
  for (let node = target.parentElement; node; node = node.parentElement) {
    const page = node === document.scrollingElement;
    if (!page && !/auto|scroll/.test(getComputedStyle(node).overflowX)) continue;
    if (!(node.scrollWidth > node.clientWidth + 1)) continue;
    const box = rectOf(target);
    const area = page ? { left: 0, right: view.w } : rectOf(node);
    const delta = deltaInto({ top: box.left, bottom: box.right }, { top: area.left, bottom: area.right });
    if (Math.abs(delta) >= 1) node.scrollLeft += delta;
  }
}

/** The part of a spotlight that is inside the window. */
function insideWindow({ x, y, w, h, r }, view) {
  const left = Math.min(Math.max(0, x), view.w);
  const top = Math.min(Math.max(0, y), view.full);
  return { x: left, y: top, w: Math.max(0, Math.min(view.w, x + w) - left), h: Math.max(0, Math.min(view.full, y + h) - top), r };
}

/** The spotlight: the target with a little air and the target's own corners, wherever it is (also out of the window). */
const spotOf = (box, radius) => ({ x: box.left - PAD, y: box.top - PAD, w: box.right - box.left + 2 * PAD, h: box.bottom - box.top + 2 * PAD, r: radius ? radius + PAD : 10 });

/** The same, cut to the window when any of it is there. */
function spotShown(box, radius, view) {
  const spot = spotOf(box, radius);
  const cut = insideWindow(spot, view);
  return cut.w > 0 && cut.h > 0 ? cut : spot;
}

/** A click step's target that is not a control (a row, a card) can be focused and pressed while the step is on. */
function makePressable(target) {
  if (target.matches(NATIVE)) return null;
  const before = { tabindex: target.getAttribute('tabindex'), role: target.getAttribute('role') };
  target.setAttribute('tabindex', '0');
  target.setAttribute('role', 'button');
  return () => {
    for (const [name, value] of Object.entries(before)) {
      if (value === null) target.removeAttribute(name);
      else target.setAttribute(name, value);
    }
  };
}

/**
 * Finds each step's target and moves the spotlight and the bubble to it, writing their styles directly: no React state
 * per frame. While something moves it runs on every frame; at rest it sleeps, and scrolling, resizing, changes of the
 * page and a slow look wake it.
 */
export function createStage(live) {
  const spot = createGlide(GLIDE);
  const bubble = createGlide(GLIDE);
  let frame = 0;
  let quiet = 0;
  let step = null;
  let index = -1;
  let phase = 'seek'; // 'seek': looking for the target; 'placing': found, its text is being rendered; 'shown'
  let seek = null;
  let target = null;
  let radius = 0;
  let restore = null;
  let wasDone = null;
  let goneSince = 0;
  let chain = [];
  let scrolling = null; // { started, items: [{ node, from, delta, set }] }
  let lastScroll = -Infinity;
  let seenAt = null; // where its scrollers stood when the target was last in view; null: not seen yet since it was planned
  let replans = 0;
  let leftAt = null; // where the scrollers stood when the user's scroll stopped the way to the target
  let cutOff = false; // the target was replaced while scrolling to it: the way is planned again at once
  let size = { w: 320, h: 140 };
  let textHeight = 0;
  let side = null;
  let last = null; // where the spotlight and the bubble were last sent
  let kept = null; // the same, while the next target is looked for: both stay (or finish getting) there
  const written = new WeakMap(); // the styles set on each node, so nothing is written twice

  const setStyle = (node, name, value) => {
    const styles = written.get(node) ?? {};
    if (styles[name] === value) return;
    written.set(node, { ...styles, [name]: value });
    node.style[name] = value;
  };

  const viewOf = () => ({ w: window.innerWidth, h: window.innerHeight - (live.current.demo ? BANNER_H : 0), full: window.innerHeight });

  const letGo = () => {
    restore?.();
    restore = null;
    target = null;
  };

  const lookFor = (now, options = {}) => {
    phase = 'seek';
    seek = { since: now, entered: now, lost: LOST_MS, last: null, still: 0, found: 0, toggled: false, ensured: 0, ...options };
    scrolling = null;
    kept = last ?? kept;
  };

  const enter = () => {
    const { steps, index: next } = live.current;
    if (next === index && steps[next] === step) return;
    letGo();
    index = next;
    step = steps[next];
    wasDone = step.until ? Boolean(step.until()) : null;
    lookFor(performance.now());
    wake();
  };

  const take = (node) => {
    letGo();
    target = node;
    radius = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
    if (step.click && !step.buttons) restore = makePressable(node);
  };

  const show = (mode) => {
    const { shown, setShown } = live.current;
    if (shown.index === index && shown.mode === mode) return false;
    setShown({ index, mode });
    return true;
  };

  function seekTarget(now) {
    const { steps, preparing, onLost } = live.current;
    if (preparing) seek.since = now;
    const ready = !preparing && (pageReady(steps, index, window.location.pathname + window.location.search) || now - seek.since > PAGE_MS);
    const selector = targetSelector(step.target);
    if (ready && !selector) return arrive(null);
    let node = ready ? findTarget(selector) : null;
    if (ready && !node && step.ensure && now - seek.ensured > SLOW_MS) {
      seek.ensured = now;
      tourAction(step.ensure);
    }
    // a press that opens something is shown before it: what an earlier visit left open is closed first
    if (node && step.toggle && !seek.toggled) {
      seek.toggled = true;
      if (node.getAttribute('aria-expanded') === 'true') {
        tourAction(() => node.click());
        node = null;
      }
    }
    if (node) {
      const box = rectOf(node);
      seek.still = seek.last && same(seek.last, box) ? seek.still + 1 : 0;
      seek.last = box;
      seek.found ||= now;
      if (seek.still >= 1 || now - seek.found > SETTLE_MS || carried(node)) arrive(node);
      return undefined;
    }
    seek.last = null;
    seek.found = 0;
    const waited = now - seek.since;
    if (step.after && waited > seek.lost) {
      const opener = openerOf(steps, index);
      if (opener !== index) return onLost(opener);
    }
    if (selector && waited > MISSING_MS) show('missing');
    else if (now - seek.entered > (bubble.at ? GRACE_MS : FIRST_GRACE_MS) && !(live.current.shown.mode === 'missing' && live.current.shown.index === index)) show('loading');
    return undefined;
  }

  function arrive(node) {
    if (node) take(node);
    phase = 'placing';
    if (!show('step')) present(); // the same step again (its element came back): nothing to render first
  }

  /** The rendered text is in: its size is known, so the one move to the final place starts now. */
  function present() {
    const { bubble: box, text, spot: ring } = live.current.nodes();
    if (!box || !step) return;
    const { mode, index: shownIndex } = live.current.shown;
    if (shownIndex !== index) return;
    const now = performance.now();
    const instant = prefersReducedMotion() || !bubble.at;
    const view = viewOf();
    setStyle(box, 'height', 'auto');
    size = { w: box.offsetWidth, h: naturalHeight(box, '.tour-text.out') };
    textHeight = text?.offsetHeight ?? 0;
    if (mode === 'step') {
      phase = 'shown';
      goneSince = 0;
      kept = null;
      if (target) {
        scrollSideways(target, view);
        chain = scrollersOf(target);
        planScroll(now, view);
        seenAt = null;
        leftAt = null;
        replans = 0;
        cutOff = false;
      }
      focusStep();
    } else if (mode === 'loading' && bubble.at) size.h = Math.max(size.h, bubble.at.h); // no shrinking for the short text
    ring.classList.toggle('none', mode !== 'step' || !target);
    last = null;
    const to = targets(view);
    if (to.spot) spot.retarget(to.spot, now, instant || !spot.at);
    bubble.retarget(to.bubble, now, instant);
    paint(now);
    box.classList.remove('off');
    wake();
  }

  /** The scroll that brings the target into view (none when it is there), eased along with the glide. */
  function planScroll(now, view) {
    const deltas = scrollPlan({ box: rectOf(target), scrollers: chain.map((item) => scrollerBox(item, target, view)), size, view });
    const items = chain.map(({ node }, at) => ({ node, from: node.scrollTop, delta: deltas[at], set: node.scrollTop })).filter((item) => item.delta);
    scrolling = items.length ? { started: prefersReducedMotion() ? now - GLIDE.duration : now, items } : null;
    side = null;
  }

  /**
   * The target was left out of view, and not by the user's choice: replaced while it was scrolled to, pushed away by
   * content that came late, or the way to it stopped by a small scroll. Once the user's scroll rests it is planned
   * again. A target that was seen, and then scrolled away from, stays where the user put it.
   */
  function planAgain(now, view) {
    if (phase !== 'shown' || !target || scrolling) return false;
    if (!cutOff) {
      if (now - lastScroll < SCROLL_REST_MS) return false;
      const places = chain.map(({ node }) => node.scrollTop);
      if (inSight(rectOf(target), chain.map((item) => scrollerBox(item, target, view)), view)) {
        seenAt = places;
        leftAt = null;
        replans = 0;
        return false;
      }
      const beyond = (from, far) => Boolean(from) && places.some((place, at) => Math.abs(place - (from[at] ?? place)) > far);
      if (beyond(seenAt, 2) || beyond(leftAt, SMALL_SCROLL_PX) || replans >= REPLANS) return false;
    }
    cutOff = false;
    replans += 1;
    planScroll(now, view);
    return Boolean(scrolling);
  }

  function focusStep() {
    if (target && interactive(step)) {
      (target.matches(FOCUSABLE) ? target : (target.querySelector(FOCUSABLE) ?? target)).focus?.({ preventScroll: true });
      return;
    }
    const active = document.activeElement;
    if (active?.closest?.('.tour-bubble') && !active.disabled) return;
    window.setTimeout(() => {
      if (phase === 'shown' && !interactive(step)) tourButton(live.current.nodes().tour)?.focus({ preventScroll: true });
    }, 0);
  }

  /** Where everything belongs right now: the spotlight on the target as it is, the bubble by where it will be. */
  function targets(view) {
    if (phase !== 'shown' || !target) {
      const centre = placeBubble(null, size, view);
      const keep = (value, room, own) => Math.min(Math.max(EDGE, value), Math.max(EDGE, room - own - EDGE));
      const at = kept ? { x: keep(kept.bubble.x, view.w, size.w), y: keep(kept.bubble.y, view.h, size.h) } : { x: centre.left, y: centre.top };
      return { spot: kept?.spot ?? null, bubble: { ...at, h: size.h } };
    }
    const rect = rectOf(target);
    // what is still to be scrolled: where the target ends is what the spotlight glides to, moving along with the target,
    // so one that comes in from outside the window is never squeezed at its edge
    const ahead = scrolling ? chain.map(({ node }) => scrolling.items.find((item) => item.node === node)).map((item) => (item ? item.from + item.delta - item.node.scrollTop : 0)) : chain.map(() => 0);
    const clips = chain.map((item, at) => (item.page ? null : { ...rectOf(item.node), later: ahead.slice(at + 1).reduce((sum, value) => sum + value, 0) }));
    const box = clipBox(rect, clips.filter(Boolean));
    const rest = ahead.reduce((sum, value) => sum + value, 0);
    const final = clipBox(shiftBox(rect, rest), clips.filter(Boolean).map((clip) => shiftBox(clip, clip.later)));
    const place = placeBubble(final, size, view, side);
    const flipped = side !== null && place.side !== side;
    side = place.side;
    const shown = spotShown(final, radius, view);
    return { box, flipped, spot: { ...shown, y: shown.y + rest }, bubble: { x: place.left, y: place.top, h: size.h } };
  }

  /** One frame of the planned scroll. Returns true when the user's own scroll stopped it. */
  function scrollOn(now) {
    if (!scrolling) return false;
    const done = GLIDE.ease((now - scrolling.started) / GLIDE.duration);
    for (const item of scrolling.items) {
      // someone else scrolled it meanwhile (the wheel): theirs wins
      if (Math.abs(item.node.scrollTop - item.set) > 2) {
        leftAt = chain.map(({ node }) => scrolling.items.find((one) => one.node === node)?.set ?? node.scrollTop);
        scrolling = null;
        lastScroll = now;
        return true;
      }
      item.node.scrollTop = item.from + item.delta * done;
      item.set = item.node.scrollTop;
    }
    if (done >= 1) {
      scrolling = null;
      seenAt = chain.map(({ node }) => node.scrollTop); // brought into view: from here on, where the user scrolls is theirs
    }
    return false;
  }

  function paint(now) {
    const { spot: ring, bubble: box, copy, catcher } = live.current.nodes();
    if (!box) return;
    const view = viewOf();
    const scrolled = Boolean(scrolling);
    const stopped = scrollOn(now);
    const again = planAgain(now, view) || stopped; // another place to end at: on from where they are on screen
    const to = targets(view);
    if (again) {
      spot.retarget(to.spot, now, prefersReducedMotion());
      bubble.retarget(to.bubble, now, prefersReducedMotion());
    } else if (last && !scrolled && now - lastScroll > 120) {
      const jumped = to.spot && last.spot && Math.max(...['x', 'y', 'w', 'h'].map((key) => Math.abs(to.spot[key] - last.spot[key]))) > JUMP_PX;
      if ((jumped && !carried(target)) || to.flipped) {
        const instant = prefersReducedMotion();
        if (jumped) spot.retarget(to.spot, now, instant);
        bubble.retarget(to.bubble, now, instant);
      }
    } else if (last && to.flipped) bubble.retarget(to.bubble, now, prefersReducedMotion());
    const before = last;
    last = to;
    if (to.spot) {
      const at = insideWindow(spot.step(to.spot, now), view);
      setStyle(ring, 'transform', `translate(${at.x}px, ${at.y}px)`);
      setStyle(ring, 'width', `${at.w}px`);
      setStyle(ring, 'height', `${at.h}px`);
      setStyle(ring, 'borderRadius', `${at.r}px`);
    }
    const at = bubble.step(to.bubble, now);
    const rest = bubble.moving ? (value) => value : Math.round;
    setStyle(box, 'transform', `translate(${rest(at.x)}px, ${rest(at.y)}px)`);
    setStyle(box, 'height', `${at.h}px`);
    // a text longer than the window scrolls, once the bubble has its size
    setStyle(copy, 'overflowY', !bubble.moving && textHeight > copy.clientHeight + 2 ? 'auto' : 'hidden');
    // the control itself is open from the moment it is found, wherever the spotlight still is on its way
    const open = to.box && interactive(step) ? insideWindow(spotOf(to.box, 0), view) : null;
    setStyle(catcher, 'clipPath', open ? `path(evenodd, "M0 0H${view.w}V${view.full}H0Z M${open.x} ${open.y}h${open.w}v${open.h}h${-open.w}Z")` : 'none');
    const moved = !before || ['spot', 'bubble'].some((part) => JSON.stringify(before[part]) !== JSON.stringify(to[part]));
    if (moved || spot.moving || bubble.moving || scrolling) quiet = 0;
  }

  /** Still the same element, or another one in its place (the page re-rendered it), or gone. */
  function follow(now) {
    if (!target) return true;
    const node = findTarget(targetSelector(step.target));
    if (node === target) {
      goneSince = 0;
      return true;
    }
    if (node) {
      take(node);
      chain = scrollersOf(node);
      if (scrolling) {
        cutOff = true;
        seenAt = null;
        leftAt = null;
        scrolling = null;
      }
      goneSince = 0;
      if (interactive(step) && document.activeElement === document.body) focusStep();
      return true;
    }
    goneSince ||= now;
    if (now - goneSince > 150) {
      letGo();
      lookFor(now, { lost: GONE_MS });
    }
    return false;
  }

  function run(now) {
    const { leaving, onUntil, nodes } = live.current;
    if (leaving || !step || !nodes().bubble) return;
    quiet += 1;
    if (step.until) {
      const done = Boolean(step.until());
      if (done && wasDone === false) {
        wasDone = done;
        onUntil();
        return;
      }
      wasDone = done;
    }
    if (phase === 'seek') {
      seekTarget(now);
      // "not found" is a rest too: a change of the page or the slow look finds it from there
      const { shown } = live.current;
      if (seek?.found || shown.mode !== 'missing' || shown.index !== index) quiet = 0;
      if (phase === 'seek' && last) paint(now); // a glide under way ends, the bubble keeps its place
    } else if (phase === 'shown') {
      if (follow(now)) {
        const { text } = live.current.nodes();
        if (text && text.offsetHeight !== textHeight) present(); // the text itself changed size (a font, the text-size setting)
        else paint(now);
      } else quiet = 0;
    }
    if (quiet < QUIET_FRAMES) request();
  }

  function request() {
    if (!frame) frame = requestAnimationFrame((now) => {
      frame = 0;
      run(now);
    });
  }
  function wake() {
    quiet = 0;
    request();
  }

  const onScroll = () => {
    lastScroll = performance.now();
    wake();
  };
  const onResize = () => {
    if (phase === 'shown') present();
    else wake();
  };
  const observer = new MutationObserver((records) => {
    const { tour } = live.current.nodes();
    if (records.some((record) => !tour?.contains(record.target))) wake();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  window.addEventListener('resize', onResize);
  const starts = ['transitionrun', 'animationstart', 'input', 'change'];
  starts.forEach((name) => document.addEventListener(name, wake, true));
  const slow = window.setInterval(() => {
    if (!frame) run(performance.now());
  }, SLOW_MS);

  return {
    enter,
    present: () => {
      if (phase === 'placing' || live.current.shown.mode !== 'step') present();
    },
    destroy() {
      cancelAnimationFrame(frame);
      window.clearInterval(slow);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      starts.forEach((name) => document.removeEventListener(name, wake, true));
      letGo();
    },
  };
}

/** live: { steps, index, demo, preparing, leaving, shown, setShown, nodes, onLost, onUntil }, the latest of each. */
export function useTourStage(live) {
  const latest = useRef(live);
  const stage = useRef(null);
  useLayoutEffect(() => {
    latest.current = live;
  });
  useLayoutEffect(() => {
    stage.current = createStage(latest);
    return () => {
      stage.current.destroy();
      stage.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    stage.current?.enter();
  }, [live.index, live.steps]);
  useLayoutEffect(() => {
    stage.current?.present();
  }, [live.shown]);
}

import { describe, expect, it, vi } from 'vitest';

import { EASE_DRAWER } from '@/lib/motion';
import { bezier, createGlide } from './glide';
import { placeBubble } from './placeBubble';
import { endTour, findTarget, pageReady, undoNeeded } from './reconcile';
import { clipBox, deltaInto, inSight, scrollPlan } from './scrollPlan';

const box = (top, bottom, left = 400, right = 500) => ({ top, bottom, left, right, width: right - left, height: bottom - top });
const size = { w: 320, h: 140 };
const view = { w: 1000, h: 600 };

describe('glide', () => {
  const ease = bezier(EASE_DRAWER);
  it('the curve starts at 0, ends at 1 and only grows', () => {
    expect([ease(-1), ease(0), ease(1), ease(2)]).toEqual([0, 0, 1, 1]);
    for (let t = 0; t < 1; t += 0.05) expect(ease(t + 0.05)).toBeGreaterThanOrEqual(ease(t));
  });
  it('appears at the first target, then glides from there and lands exactly', () => {
    const glide = createGlide({ duration: 400, ease });
    glide.retarget({ x: 10 }, 0);
    expect(glide.step({ x: 10 }, 0)).toEqual({ x: 10 });
    glide.retarget({ x: 110 }, 0);
    expect(glide.step({ x: 110 }, 0).x).toBe(10);
    const middle = glide.step({ x: 110 }, 100).x;
    expect(middle).toBeGreaterThan(10);
    expect(middle).toBeLessThan(110);
    expect(glide.step({ x: 110 }, 400)).toEqual({ x: 110 });
    expect(glide.moving).toBe(false);
  });
  it('a new target half way continues from the place on screen, without a jump', () => {
    const glide = createGlide({ duration: 400, ease });
    glide.step({ x: 0 }, 0);
    glide.retarget({ x: 100 }, 0);
    const there = glide.step({ x: 100 }, 80).x;
    glide.retarget({ x: -50 }, 80);
    expect(glide.step({ x: -50 }, 80).x).toBeCloseTo(there);
  });
  it('sticks to a moving target once it arrived, and arrives at a target that moves meanwhile', () => {
    const glide = createGlide({ duration: 400, ease });
    glide.step({ y: 0 }, 0);
    glide.retarget({ y: 100 }, 0);
    expect(glide.step({ y: 160 }, 400).y).toBe(160);
    expect(glide.step({ y: 175 }, 410).y).toBe(175);
  });
  it('reduced motion: at once', () => {
    const glide = createGlide({ duration: 400, ease });
    glide.step({ x: 0 }, 0);
    glide.retarget({ x: 100 }, 0, true);
    expect(glide.step({ x: 100 }, 0).x).toBe(100);
  });
});

describe('placement keeps its side', () => {
  it('stays above while it fits there, though under fits again', () => {
    expect(placeBubble(box(400, 440), size, view).side).toBe('above');
    expect(placeBubble(box(390, 420), size, view, 'above').side).toBe('above');
    expect(placeBubble(box(390, 420), size, view).side).toBe('under');
  });
  it('moves when its side has no room left', () => {
    expect(placeBubble(box(20, 60), size, view, 'above').side).toBe('under');
  });
});

describe('scroll plan', () => {
  const page = (over = {}) => ({ page: true, top: 80, bottom: 600, at: 0, max: 1000, ...over });
  const plan = (target, scrollers, free = view) => scrollPlan({ box: target, scrollers, size, view: free });
  it('does not scroll for a target that is seen whole with room for the bubble', () => {
    expect(plan(box(200, 240), [page()])).toEqual([0]);
  });
  it('scrolls down just enough to show the target, and leaves room for the bubble', () => {
    const [delta] = plan(box(900, 940), [page()]);
    expect(940 - delta).toBeLessThanOrEqual(588);
    expect(placeBubble(box(900 - delta, 940 - delta), size, view).side).toMatch(/under|above/);
  });
  it('keeps clear of the demo banner', () => {
    const [delta] = plan(box(560, 590), [page()], { w: 1000, h: 536 });
    expect(590 - delta).toBeLessThanOrEqual(524);
  });
  it('keeps clear of the demo banner inside a drawer or a dialog too', () => {
    const [delta] = plan(box(560, 590), [{ top: 0, bottom: 600, at: 0, max: 500 }], { w: 1000, h: 536 });
    expect(590 - delta).toBeLessThanOrEqual(524);
  });
  it('tells a target that is seen from one that is not', () => {
    expect(inSight(box(100, 140), [page()], view)).toBe(true);
    expect(inSight(box(50, 90), [page()], view)).toBe(false); // under the top bar
    expect(inSight(box(590, 640), [page()], view)).toBe(false);
    expect(inSight(box(-500, 3000), [page()], view)).toBe(true);
  });
  it('never asks for more than the page can scroll', () => {
    expect(plan(box(900, 940), [page({ at: 990 })])).toEqual([10]);
    expect(plan(box(900, 940), [page({ max: 0 })])).toEqual([0]);
  });
  it('scrolls the inner list first, and the page only for what is left', () => {
    const [inner, outer] = plan(box(700, 740), [{ top: 100, bottom: 400, at: 0, max: 800 }, page()]);
    expect(inner).toBeGreaterThanOrEqual(352);
    expect(740 - inner - outer).toBeLessThanOrEqual(400);
  });
  it('a target taller than the window shows its nearest end, and stays when it already fills it', () => {
    expect(deltaInto(box(300, 1500), { top: 90, bottom: 588 })).toBe(210);
    expect(deltaInto(box(-200, 1500), { top: 90, bottom: 588 })).toBe(0);
  });
  it('spotlights only the part of a long list that is seen', () => {
    expect(clipBox(box(100, 2000), [{ top: 120, bottom: 500 }])).toMatchObject({ top: 120, bottom: 500, height: 380 });
  });
});

describe('finding the target', () => {
  const node = (width, height, ghost = false) => ({ getBoundingClientRect: () => ({ width, height }), closest: () => (ghost ? {} : null) });
  it('skips a folded element and the copy a closing dialog leaves behind', () => {
    const real = node(100, 20);
    expect(findTarget('.x', { querySelectorAll: () => [node(100, 0), node(100, 20, true), real] })).toBe(real);
    expect(findTarget('.x', { querySelectorAll: () => [node(100, 0)] })).toBe(null);
  });
  it('waits for the route, and for dialogs of an earlier step to close', () => {
    const steps = [{ route: '/a?x=1' }, { modal: true }];
    const doc = (open) => ({ querySelector: () => (open ? {} : null) });
    expect(pageReady(steps, 0, '/b', doc(false))).toBe(false);
    expect(pageReady(steps, 0, '/a?x=1', doc(true))).toBe(false);
    expect(pageReady(steps, 0, '/a?x=1', doc(false))).toBe(true);
    expect(pageReady(steps, 1, '/a?x=1', doc(true))).toBe(true);
  });
});

describe('going back', () => {
  it('undoes the dummy data only when a press is passed over', () => {
    const steps = [{}, { click: true }, {}, {}];
    expect(undoNeeded(steps, 3, 2)).toBe(false);
    expect(undoNeeded(steps, 3, 1)).toBe(true);
    expect(undoNeeded(steps, 1, 0)).toBe(false);
  });
});

describe('ending a tour', () => {
  const parts = (log, over = {}) => ({ demo: true, fade: async () => log.push('fade'), closeDialogs: async () => log.push('close'), leave: async () => log.push('leave'), goBack: () => log.push('back'), done: () => log.push('done'), ...over });
  it('gives the real data back before the page returned to, and ends', async () => {
    const log = [];
    await endTour(parts(log));
    expect(log).toEqual(['close', 'leave', 'back', 'fade', 'done']);
  });
  it('stays in view while a slow write holds the way out, and fades only over the page it went back to', async () => {
    const log = [];
    let free;
    let faded;
    const ended = endTour(parts(log, { leave: () => new Promise((resolve) => { free = resolve; }), fade: () => new Promise((resolve) => { log.push('fade'); faded = resolve; }) }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(log).toEqual(['close']);
    free();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(log).toEqual(['close', 'back', 'fade']);
    faded();
    await ended;
    expect(log.at(-1)).toBe('done');
  });
  it('a tour without dummy data only fades', async () => {
    const log = [];
    await endTour(parts(log, { demo: false }));
    expect(log).toEqual(['fade', 'done']);
  });
  it.each(['closeDialogs', 'leave', 'goBack'])('still ends, and runs the rest, when %s fails', async (name) => {
    const log = [];
    const onError = vi.fn();
    await endTour(parts(log, { onError, [name]: () => { throw new ReferenceError('goBack is not defined'); } }));
    expect(log.at(-1)).toBe('done');
    expect(log).toHaveLength(4);
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

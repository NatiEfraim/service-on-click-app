import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createStage } from './useTourStage';

/* The stage over a small fake page: rects are plain data, frames are stepped by hand (16ms each). */
const node = (rect, over = {}) => {
  const attributes = {};
  return {
    rect, style: {}, isConnected: true, parentElement: null, scrollTop: 0, scrollHeight: 0, clientHeight: 0, offsetWidth: 320, offsetHeight: 60, tagName: 'DIV',
    getBoundingClientRect() { const { top, left, width, height } = this.rect; return { top, left, width, height, right: left + width, bottom: top + height }; },
    getAttribute: (name) => attributes[name] ?? null, setAttribute: (name, value) => { attributes[name] = value; }, removeAttribute: (name) => { delete attributes[name]; },
    matches: () => true, closest: () => null, contains() { return false; }, querySelector: () => null, querySelectorAll: () => [], focus: vi.fn(), scrollIntoView: vi.fn(), click: vi.fn(),
    ...over,
  };
};

let page; // selector -> node
let clock;
let frames;
let slow;
let reduced;
let tour;
let live;
let stage;

function step(count = 1) {
  for (let i = 0; i < count; i += 1) {
    clock += 16;
    const due = frames;
    frames = [];
    for (const run of due) run(clock);
    if (i % 12 === 11) slow?.();
  }
}
const place = () => {
  const [x, y] = tour.bubble.style.transform.match(/-?[\d.]+/g).map(Number);
  return { x, y, h: parseFloat(tour.bubble.style.height) };
};
const spot = () => {
  const [x, y] = tour.spot.style.transform.match(/-?[\d.]+/g).map(Number);
  return { x, y, w: parseFloat(tour.spot.style.width), h: parseFloat(tour.spot.style.height) };
};
const goTo = (index) => {
  live.current.index = index;
  stage.enter();
};

beforeEach(() => {
  page = {};
  clock = 0;
  frames = [];
  reduced = false;
  const classes = new Set(['none']);
  const height = { 0: 100, 1: 180, 2: 100, loading: 70 };
  tour = { tour: node({}), catcher: node({}), copy: node({}), text: node({}), spot: node({}) };
  tour.spot.classList = { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)), contains: (name) => classes.has(name) };
  tour.bubble = node({}, { classList: { remove: vi.fn() } });
  tour.bubble.getBoundingClientRect = () => ({ height: tour.bubble.style.height === 'auto' ? (height[live.current.shown.mode === 'step' ? live.current.shown.index : 'loading'] ?? 100) : parseFloat(tour.bubble.style.height) });
  const scrolling = node({}, { clientHeight: 800, scrollHeight: 800 });
  const doc = {
    body: node({}), activeElement: null, scrollingElement: scrolling, documentElement: { getAttribute: () => null }, addEventListener() {}, removeEventListener() {},
    querySelector: () => null, querySelectorAll: (selector) => (page[selector] ? [page[selector]] : []),
  };
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', {
    innerWidth: 1200, innerHeight: 800, location: { pathname: '/', search: '' }, matchMedia: () => ({ matches: reduced }), addEventListener() {}, removeEventListener() {},
    setInterval: (run) => { slow = run; return 1; }, clearInterval() {}, setTimeout: (run) => run(),
  });
  vi.stubGlobal('performance', { now: () => clock });
  vi.stubGlobal('requestAnimationFrame', (run) => frames.push(run));
  vi.stubGlobal('cancelAnimationFrame', () => { frames = []; });
  vi.stubGlobal('getComputedStyle', () => ({ borderTopLeftRadius: '6px', overflowY: 'visible', position: 'static' }));
  vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} });
  live = { current: { steps: [{ target: '.a', text: 'a' }, { target: '.b', text: 'b', click: true }, { target: '.c', text: 'c' }], index: 0, demo: false, preparing: false, leaving: false, shown: { index: null, mode: 'wait' }, nodes: () => tour, onLost: vi.fn(), onUntil: vi.fn() } };
  live.current.setShown = vi.fn((shown) => {
    live.current.shown = shown;
    stage.present();
  });
  page['.a'] = node({ top: 100, left: 100, width: 100, height: 40 });
  page['.b'] = node({ top: 100, left: 900, width: 200, height: 60 });
  stage = createStage(live);
  stage.enter();
});
afterEach(() => {
  stage.destroy();
  vi.unstubAllGlobals();
});

describe('the stage', () => {
  it('appears at the first target, without a way through the centre', () => {
    step(6);
    expect(spot()).toEqual({ x: 92, y: 92, w: 116, h: 56 });
    expect(place()).toMatchObject({ y: 160, h: 100 });
  });

  it('glides in one way to the next target: place and height together, never through 0x0 or past either end', () => {
    step(40);
    const from = place();
    goTo(1);
    let lastX = from.x;
    let lastH = from.h;
    for (let i = 0; i < 60; i += 1) {
      step();
      const at = place();
      expect(at.x).toBeGreaterThanOrEqual(lastX - 0.5);
      expect(at.h).toBeGreaterThanOrEqual(lastH - 0.01);
      expect(at.x - lastX).toBeLessThan(180); // no jump
      expect(spot().w).toBeGreaterThanOrEqual(116);
      lastX = at.x;
      lastH = at.h;
    }
    expect(spot()).toEqual({ x: 892, y: 92, w: 216, h: 76 });
    expect(place()).toEqual({ x: 840, y: 180, h: 180 });
  });

  it('turning back half way goes on from the place on screen', () => {
    step(40);
    goTo(1);
    step(10);
    const there = spot().x;
    expect(there).toBeGreaterThan(92);
    goTo(0);
    step();
    expect(Math.abs(spot().x - there)).toBeLessThan(180);
    step(60);
    expect(spot().x).toBe(92);
  });

  it('a missing target: the bubble keeps its place and its text, then says it loads, never shrinking', () => {
    step(40);
    const from = place();
    goTo(2);
    step(20);
    expect(place()).toEqual(from);
    expect(live.current.shown).toEqual({ index: 0, mode: 'step' });
    step(20);
    expect(live.current.shown).toEqual({ index: 2, mode: 'loading' });
    expect(place()).toEqual(from);
    page['.c'] = node({ top: 300, left: 500, width: 100, height: 40 });
    step(60);
    expect(live.current.shown).toEqual({ index: 2, mode: 'step' });
    expect(spot()).toMatchObject({ x: 492, y: 292 });
  });

  it('says "not found" in the end, with the hole filled', () => {
    step(40);
    goTo(2);
    step(450);
    expect(live.current.shown.mode).toBe('missing');
    expect(tour.spot.classList.contains('none')).toBe(true);
  });

  it('sleeps at rest, sets no state then, and follows the target exactly when it moves', () => {
    step(100);
    expect(frames).toHaveLength(0);
    const calls = live.current.setShown.mock.calls.length;
    step(100);
    expect(live.current.setShown.mock.calls.length).toBe(calls);
    page['.a'].rect = { ...page['.a'].rect, top: 120 };
    step(13);
    expect(spot().y).toBe(112);
  });

  it('opens the control of a click step while the spotlight is still on its way, and only that', () => {
    step(40);
    expect(tour.catcher.style.clipPath).toBe('none');
    goTo(1);
    step(6);
    expect(spot().x).toBeLessThan(892);
    expect(tour.catcher.style.clipPath).toContain('M892 92h216v76');
  });

  it('reduced motion: everything is at its place at once', () => {
    step(40);
    reduced = true;
    goTo(1);
    step(4);
    expect(spot().x).toBe(892);
    expect(place()).toEqual({ x: 840, y: 180, h: 180 });
  });

  it('an earlier step\'s open state is closed before a toggle step is shown', () => {
    step(10);
    page['.b'].setAttribute('aria-expanded', 'true');
    page['.b'].click = vi.fn(() => page['.b'].setAttribute('aria-expanded', 'false'));
    live.current.steps[1].toggle = true;
    goTo(1);
    step(20);
    expect(page['.b'].click).toHaveBeenCalledTimes(1);
  });

  it('what a step works in went away: back to the step that opens it', () => {
    live.current.steps[2].after = true;
    page['.c'] = node({ top: 300, left: 500, width: 100, height: 40 });
    goTo(2);
    step(40);
    delete page['.c'];
    step(90);
    expect(live.current.onLost).toHaveBeenCalledWith(1);
  });
});

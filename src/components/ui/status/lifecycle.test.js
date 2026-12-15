import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRunner } from './runner';
import { createIconPhysics } from './iconPhysics';

afterEach(() => vi.unstubAllGlobals());

function environment() {
  const frames = new Map();
  let id = 0;
  const motion = new EventTarget();
  motion.matches = false;
  const document = new EventTarget();
  document.hidden = false;
  const observers = [];
  vi.stubGlobal('window', { matchMedia: () => motion });
  vi.stubGlobal('document', document);
  vi.stubGlobal('requestAnimationFrame', (callback) => { frames.set(++id, callback); return id; });
  vi.stubGlobal('cancelAnimationFrame', (key) => frames.delete(key));
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback) { this.callback = callback; this.disconnect = vi.fn(); observers.push(this); }
    observe() {}
  });
  const element = () => Object.assign(new EventTarget(), {
    style: {}, dataset: {}, clientWidth: 900,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 900, bottom: 800, width: 900, height: 800 }),
  });
  return { frames, motion, document, observers, element, step(now) {
    const pending = [...frames.values()]; frames.clear(); pending.forEach((callback) => callback(now));
  } };
}

describe('status animation lifecycle', () => {
  it('stops after a collision and resets the score and obstacles on restart', () => {
    const env = environment();
    const slot = env.element();
    const image = {};
    slot.querySelector = () => image;
    const onScore = vi.fn(), onPhase = vi.fn();
    const game = createRunner({ scene: env.element(), ground: env.element(), player: env.element(), slots: [slot], onScore, onPhase });
    game.start();
    for (let now = 100; now < 10000 && env.frames.size; now += 35) env.step(now);
    expect(onPhase).toHaveBeenLastCalledWith('over');
    expect(env.frames.size).toBe(0);
    expect(onScore.mock.lastCall[0].score).toBeGreaterThan(0);
    game.start();
    expect(onPhase).toHaveBeenLastCalledWith('running');
    expect(onScore).toHaveBeenLastCalledWith({ score: 0, cleared: 0, speed: 230 });
    expect(slot.style.visibility).toBe('hidden');
    expect(env.frames.size).toBe(1);
    game.destroy();
  });

  it('pauses the runner when hidden, resumes without time catch-up, and cleans up', () => {
    const env = environment();
    const scene = env.element(), ground = env.element();
    const onScore = vi.fn(), onPhase = vi.fn();
    const game = createRunner({ scene, ground, player: env.element(), slots: [], onScore, onPhase });
    expect(env.frames.size).toBe(0);
    game.start(); env.step(100); env.step(200);
    const beforePause = ground.style.transform;
    env.document.hidden = true;
    env.document.dispatchEvent(new Event('visibilitychange'));
    expect(onPhase).toHaveBeenLastCalledWith('paused');
    expect(env.frames.size).toBe(0);
    env.document.hidden = false;
    game.togglePause(); env.step(10000);
    expect(ground.style.transform).toBe(beforePause);
    game.destroy();
    expect(env.frames.size).toBe(0);
    expect(env.observers[0].disconnect).toHaveBeenCalledOnce();
    env.document.hidden = true;
    env.document.dispatchEvent(new Event('visibilitychange'));
    expect(onPhase).toHaveBeenLastCalledWith('running');
  });

  it('removes ground scrolling immediately when reduced motion is enabled', () => {
    const env = environment();
    const ground = env.element();
    const game = createRunner({ scene: env.element(), ground, player: env.element(), slots: [], onScore() {}, onPhase() {} });
    game.start(); env.step(100); env.step(200);
    expect(ground.style.transform).not.toBe('none');
    env.motion.matches = true;
    env.motion.dispatchEvent(new Event('change'));
    expect(ground.style.transform).toBe('none');
    game.destroy();
    ground.style.transform = 'untouched';
    env.motion.dispatchEvent(new Event('change'));
    expect(ground.style.transform).toBe('untouched');
  });

  it('keeps floating icons still for reduced motion and respects pause after visibility changes', () => {
    const env = environment();
    env.motion.matches = true;
    const physics = createIconPhysics(env.element(), env.element(), [env.element()]);
    expect(env.frames.size).toBe(0);
    env.motion.matches = false;
    env.motion.dispatchEvent(new Event('change'));
    expect(env.frames.size).toBe(1);
    physics.setPaused(true);
    env.document.dispatchEvent(new Event('visibilitychange'));
    expect(env.frames.size).toBe(0);
    physics.setPaused(false);
    expect(env.frames.size).toBe(1);
    physics.destroy();
    env.motion.dispatchEvent(new Event('change'));
    env.document.dispatchEvent(new Event('visibilitychange'));
    expect(env.frames.size).toBe(0);
    expect(env.observers[0].disconnect).toHaveBeenCalledOnce();
  });
});

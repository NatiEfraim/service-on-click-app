import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({ effects: [], nextId: 0 }));
vi.mock('react', () => ({
  useId: () => String(++hooks.nextId),
  useRef: (current) => ({ current }),
  useEffect: (effect) => hooks.effects.push(effect),
}));

import { hasOpenOverlay, useOverlay } from './overlay';

let cleanups;
let frames;
let doc;

function element({ tabIndex = 0, disabled = false, hidden = false, input = false } = {}) {
  const el = {
    tabIndex,
    matches: (selector) => selector === ':disabled' ? disabled : input,
    closest: () => hidden ? {} : null,
    getClientRects: () => [{}],
    hasAttribute: () => false,
    setAttribute: vi.fn(),
    focus: vi.fn(() => { doc.activeElement = el; }),
  };
  return el;
}

function container(items = []) {
  return {
    ...element({ tabIndex: -1 }),
    querySelectorAll: () => items,
    querySelector: () => null,
    contains: (el) => items.includes(el),
  };
}

function mount(box, options) {
  // eslint-disable-next-line react-hooks/rules-of-hooks -- React hooks are mocked to exercise effect setup and cleanup without a DOM dependency.
  useOverlay({ current: box }, options);
  const effects = hooks.effects.splice(0).map((effect) => effect()).filter(Boolean);
  const cleanup = () => { effects.splice(0).forEach((effect) => effect()); };
  cleanups.push(cleanup);
  return cleanup;
}

function key(name, shiftKey = false) {
  const event = new Event('keydown', { cancelable: true });
  Object.assign(event, { key: name, shiftKey });
  doc.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  cleanups = [];
  frames = [];
  doc = new EventTarget();
  doc.contains = () => true;
  doc.activeElement = element();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('requestAnimationFrame', (callback) => { frames.push(callback); return frames.length; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

afterEach(() => {
  cleanups.reverse().forEach((cleanup) => cleanup());
  vi.unstubAllGlobals();
});

describe('overlay keyboard and focus lifecycle', () => {
  it('does not register a closed or not-yet-positioned picker', () => {
    mount(container(), { enabled: false });
    expect(hasOpenOverlay()).toBe(false);
  });

  it('gives Escape only to the top picker, then to its parent after it closes', () => {
    const parent = vi.fn(), picker = vi.fn();
    mount(container(), { onEscape: parent });
    const close = mount(container(), { onEscape: picker });
    expect(key('Escape').defaultPrevented).toBe(true);
    expect(picker).toHaveBeenCalledOnce();
    expect(parent).not.toHaveBeenCalled();
    close();
    key('Escape');
    expect(parent).toHaveBeenCalledOnce();
  });

  it('lets the browser dismiss a native popover before the parent dialog', () => {
    const close = vi.fn();
    const box = container();
    box.querySelector = () => ({});
    mount(box, { onEscape: close });
    expect(key('Escape').defaultPrevented).toBe(false);
    expect(close).not.toHaveBeenCalled();
  });

  it('consumes Escape on a non-dismissible offline overlay', () => {
    const close = vi.fn();
    mount(container(), { onEscape: close });
    mount(container());
    expect(key('Escape').defaultPrevented).toBe(true);
    expect(close).not.toHaveBeenCalled();
  });

  it('does not let a pending parent autofocus steal focus from the top overlay', () => {
    const parent = element(), top = element();
    mount(container([parent]));
    mount(container([top]));
    frames.forEach((frame) => frame());
    expect(parent.focus).not.toHaveBeenCalled();
    expect(top.focus).toHaveBeenCalledOnce();
  });

  it('skips disabled, hidden and negative-tabindex controls on autofocus and Tab wrap', () => {
    const disabled = element({ disabled: true, input: true });
    const hidden = element({ hidden: true, input: true });
    const excluded = element({ tabIndex: -1 });
    const first = element(), last = element();
    mount(container([disabled, hidden, first, last, excluded]));
    frames.forEach((frame) => frame());
    expect(doc.activeElement).toBe(first);
    key('Tab', true);
    expect(doc.activeElement).toBe(last);
    key('Tab');
    expect(doc.activeElement).toBe(first);
  });

  it('does not restore background focus when an underlying dialog unmounts', () => {
    const background = doc.activeElement;
    const closeParent = mount(container());
    mount(container());
    closeParent();
    expect(background.focus).not.toHaveBeenCalled();
  });

  it('restores the picker trigger when the top picker closes', () => {
    mount(container());
    const trigger = element();
    doc.activeElement = trigger;
    const closePicker = mount(container());
    doc.activeElement = element();
    closePicker();
    expect(trigger.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(doc.activeElement).toBe(trigger);
  });

  it('wraps backward from the dialog container into its last control', () => {
    const last = element();
    const box = container([element(), last]);
    mount(box);
    doc.activeElement = box;
    expect(key('Tab', true).defaultPrevented).toBe(true);
    expect(doc.activeElement).toBe(last);
  });
});

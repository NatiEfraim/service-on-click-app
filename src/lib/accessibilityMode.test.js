import { describe, expect, it } from 'vitest';
import { applyAccessibilityMode, readAccessibilityMode, saveAccessibilityMode, storeKey } from './accessibilityMode';

const fakeWindow = () => {
  const data = new Map();
  return { localStorage: { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) } };
};

describe('accessibility mode preference', () => {
  it('is kept per user', () => {
    const target = fakeWindow();
    saveAccessibilityMode(target, 7, true);
    expect(readAccessibilityMode(target, 7)).toBe(true);
    expect(readAccessibilityMode(target, 8)).toBe(false);
    saveAccessibilityMode(target, 7, false);
    expect(readAccessibilityMode(target, 7)).toBe(false);
    expect(storeKey(undefined)).toBe('soc:a11y:anon');
  });
  it('survives storage that throws', () => {
    const target = { get localStorage() { throw new Error('denied'); } };
    expect(readAccessibilityMode(target, 1)).toBe(false);
    expect(saveAccessibilityMode(target, 1, true)).toBe(false);
  });
  it('sets and removes the html attribute', () => {
    const attrs = new Map();
    const root = { setAttribute: (key, value) => attrs.set(key, value), removeAttribute: (key) => attrs.delete(key) };
    applyAccessibilityMode(root, true);
    expect(attrs.get('data-a11y')).toBe('on');
    applyAccessibilityMode(root, false);
    expect(attrs.has('data-a11y')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { canUsePlainHotkey, isPaletteKey, isSlashKey, isTypingTarget, listCommand, stepIndex } from './hotkeys';

const el = (matches, extra = {}) => ({ closest: (selector) => (matches && selector ? {} : null), ...extra });
const key = (over = {}) => ({ key: '', code: '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, defaultPrevented: false, isComposing: false, target: el(false), ...over });

describe('isTypingTarget', () => {
  it('is true inside fields and editable content', () => {
    expect(isTypingTarget(el(true))).toBe(true);
    expect(isTypingTarget(el(false, { isContentEditable: true }))).toBe(true);
  });
  it('is false for plain elements and no target', () => {
    expect(isTypingTarget(el(false))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget({})).toBe(false);
  });
});

describe('palette keys', () => {
  it('Ctrl+K and Cmd+K, on any layout', () => {
    expect(isPaletteKey(key({ ctrlKey: true, code: 'KeyK', key: 'ל' }))).toBe(true);
    expect(isPaletteKey(key({ metaKey: true, key: 'k' }))).toBe(true);
    expect(isPaletteKey(key({ code: 'KeyK', key: 'k' }))).toBe(false);
    expect(isPaletteKey(key({ ctrlKey: true, shiftKey: true, code: 'KeyK' }))).toBe(false);
  });
  it('"/" but not "?"', () => {
    expect(isSlashKey(key({ key: '/' }))).toBe(true);
    expect(isSlashKey(key({ key: '.', code: 'Slash' }))).toBe(true);
    expect(isSlashKey(key({ key: '?', code: 'Slash', shiftKey: true }))).toBe(false);
  });
});

describe('canUsePlainHotkey', () => {
  it('allows a plain key on the page', () => {
    expect(canUsePlainHotkey(key({ key: 'ArrowDown' }))).toBe(true);
  });
  it('blocks while typing, with a dialog open, with modifiers, or when handled', () => {
    expect(canUsePlainHotkey(key({ target: el(true) }))).toBe(false);
    expect(canUsePlainHotkey(key(), { overlayOpen: true })).toBe(false);
    expect(canUsePlainHotkey(key({ ctrlKey: true }))).toBe(false);
    expect(canUsePlainHotkey(key({ altKey: true }))).toBe(false);
    expect(canUsePlainHotkey(key({ defaultPrevented: true }))).toBe(false);
    expect(canUsePlainHotkey(key({ isComposing: true }))).toBe(false);
  });
  it('lets a held arrow repeat, but not a held Enter', () => {
    expect(canUsePlainHotkey(key({ key: 'ArrowDown', code: 'ArrowDown', repeat: true }))).toBe(true);
    expect(canUsePlainHotkey(key({ key: 'Enter', code: 'Enter', repeat: true }))).toBe(false);
  });
});

describe('listCommand', () => {
  it('maps arrows, J/K (by code) and Enter', () => {
    expect(listCommand(key({ key: 'ArrowDown' }))).toBe('next');
    expect(listCommand(key({ key: 'ArrowUp' }))).toBe('prev');
    expect(listCommand(key({ key: 'ח', code: 'KeyJ' }))).toBe('next');
    expect(listCommand(key({ key: 'ל', code: 'KeyK' }))).toBe('prev');
    expect(listCommand(key({ key: 'Enter' }))).toBe('open');
  });
  it('ignores other keys, A/R and shifted keys', () => {
    expect(listCommand(key({ code: 'KeyA' }))).toBe(null);
    expect(listCommand(key({ code: 'KeyR' }))).toBe(null);
    expect(listCommand(key({ key: 'ArrowDown', shiftKey: true }))).toBe(null);
  });
});

describe('stepIndex', () => {
  it('starts at the first or last row', () => {
    expect(stepIndex(-1, 1, 5)).toBe(0);
    expect(stepIndex(-1, -1, 5)).toBe(4);
  });
  it('moves and stops at the ends', () => {
    expect(stepIndex(2, 1, 5)).toBe(3);
    expect(stepIndex(4, 1, 5)).toBe(4);
    expect(stepIndex(0, -1, 5)).toBe(0);
  });
  it('handles an empty or shrunk list', () => {
    expect(stepIndex(0, 1, 0)).toBe(-1);
    expect(stepIndex(9, 1, 3)).toBe(0);
  });
});

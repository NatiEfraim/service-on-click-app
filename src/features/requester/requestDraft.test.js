import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAllDrafts, readDraft, saveDraft } from './requestDraft';

describe('request drafts', () => {
  beforeEach(() => {
    const store = {};
    const storage = {
      getItem: (key) => store[key] ?? null,
      setItem: (key, value) => Object.defineProperty(store, key, { value, enumerable: true, configurable: true, writable: true }),
      removeItem: (key) => delete store[key],
    };
    vi.stubGlobal('window', { sessionStorage: new Proxy(storage, { ownKeys: () => Object.keys(store), getOwnPropertyDescriptor: (_, key) => Object.getOwnPropertyDescriptor(store, key) }) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('gives a draft back to its owner only', () => {
    saveDraft(7, { owner: 'a', values: { 1: 'x' } });
    expect(readDraft(7, 'a')?.values).toEqual({ 1: 'x' });
    expect(readDraft(7, 'b')).toBeNull();
  });

  it('drops an emptied form and everything on sign out', () => {
    saveDraft(7, { owner: 'a', values: { 1: 'x' } });
    saveDraft(7, { owner: 'a', values: { 1: '' } });
    expect(readDraft(7, 'a')).toBeNull();
    saveDraft(8, { owner: 'a', values: { 1: 'x' } });
    clearAllDrafts();
    expect(readDraft(8, 'a')).toBeNull();
  });
});

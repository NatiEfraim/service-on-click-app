import { describe, expect, it } from 'vitest';
import { changedRows, diffChips, withLeaving } from './roleChipDiff';

const chip = (key) => ({ key, label: key });
const chipsOf = (row) => row.chips.map(chip);

describe('diffChips', () => {
  it('finds added and removed chips with their old place', () => {
    const diff = diffChips([chip('a'), chip('b')], [chip('a'), chip('c')]);
    expect(diff.added).toEqual(['c']);
    expect(diff.removed).toEqual([{ chip: chip('b'), index: 1 }]);
  });
  it('counts a kept key with a new label as added, not as a leave and an arrival', () => {
    const diff = diffChips([{ key: 'r', label: 'a' }], [{ key: 'r', label: 'b' }]);
    expect(diff).toEqual({ added: ['r'], removed: [] });
  });
  it('reports nothing for the same set in another order', () => {
    expect(diffChips([chip('a'), chip('b')], [chip('b'), chip('a')])).toEqual({ added: [], removed: [] });
  });
});

describe('withLeaving', () => {
  it('puts leaving chips back where they stood', () => {
    const merged = withLeaving([chip('a'), chip('c')], [{ chip: chip('b'), index: 1 }]);
    expect(merged.map((item) => [item.key, item.leaving])).toEqual([['a', false], ['b', true], ['c', false]]);
  });
  it('clamps an index past the end', () => {
    expect(withLeaving([], [{ chip: chip('x'), index: 3 }]).map((item) => item.key)).toEqual(['x']);
  });
});

describe('changedRows', () => {
  it('never flags the first load', () => {
    const { changes } = changedRows(new Map(), [{ uuid: 'u1', chips: ['a'] }], chipsOf);
    expect(changes.size).toBe(0);
  });
  it('flags only a seen row whose chips changed', () => {
    const first = changedRows(new Map(), [{ uuid: 'u1', chips: ['a'] }, { uuid: 'u2', chips: ['b'] }], chipsOf);
    const { changes } = changedRows(first.snapshot, [{ uuid: 'u2', chips: ['b'] }, { uuid: 'u1', chips: ['a', 'z'] }, { uuid: 'u3', chips: [] }], chipsOf);
    expect([...changes.keys()]).toEqual(['u1']);
    expect(changes.get('u1').added).toEqual(['z']);
  });
  it('keeps rows hidden by a filter, so they do not flash on return', () => {
    const first = changedRows(new Map(), [{ uuid: 'u1', chips: ['a'] }], chipsOf);
    const hidden = changedRows(first.snapshot, [], chipsOf);
    expect(changedRows(hidden.snapshot, [{ uuid: 'u1', chips: ['a'] }], chipsOf).changes.size).toBe(0);
  });
  it('skips changed rows that are not eligible, but still takes their new chips', () => {
    const first = changedRows(new Map(), [{ uuid: 'u1', chips: ['a'] }, { uuid: 'u2', chips: ['b'] }], chipsOf);
    const next = changedRows(first.snapshot, [{ uuid: 'u1', chips: ['x'] }, { uuid: 'u2', chips: ['y'] }], chipsOf, (uuid) => uuid === 'u2');
    expect([...next.changes.keys()]).toEqual(['u2']);
    expect(next.snapshot.get('u1').map((item) => item.key)).toEqual(['x']);
  });
  it('does not mutate the old snapshot', () => {
    const snap = new Map();
    changedRows(snap, [{ uuid: 'u1', chips: ['a'] }], chipsOf);
    expect(snap.size).toBe(0);
  });
});

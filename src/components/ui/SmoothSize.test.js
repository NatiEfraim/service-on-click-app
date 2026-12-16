import { describe, expect, it } from 'vitest';
import { naturalHeight } from './SmoothSize';

// a fake box whose height counts only its children that are not display:none (one line of 24px per 3 chips)
function box(chips) {
  const nodes = chips.map((leaving) => ({ leaving, style: { display: leaving === 'shown-none' ? 'none' : '' } }));
  return {
    nodes,
    querySelectorAll: () => nodes.filter((node) => node.leaving),
    getBoundingClientRect: () => ({ height: Math.ceil(nodes.filter((node) => node.style.display !== 'none').length / 3) * 24 }),
  };
}

describe('naturalHeight', () => {
  it('measures the settled height without the leaving children, and puts them back', () => {
    const el = box([false, true, true, true, false]); // 5 chips (2 lines), 3 leaving → 2 stay (1 line)
    expect(naturalHeight(el, '.ppl-chip-out')).toBe(24);
    expect(el.nodes.map((node) => node.style.display)).toEqual(['', '', '', '', '']);
  });

  it('1 → 20 chips: target is the full new height', () => {
    expect(naturalHeight(box(Array(20).fill(false)), '.ppl-chip-out')).toBe(168);
  });

  it('20 → 1 chip: the 19 leaving are left out of the target', () => {
    expect(naturalHeight(box([false, ...Array(19).fill(true)]), '.ppl-chip-out')).toBe(24);
  });

  it('no selector: plain height', () => {
    expect(naturalHeight(box([true, true, true, true]))).toBe(48);
  });
});

describe('heightStep', async () => {
  const { heightStep } = await import('./SmoothSize');
  it('key → null mid-glide keeps the glide running', () => expect(heightStep(null, true)).toBe('keep'));
  it('key → null at rest only records', () => expect(heightStep(undefined, false)).toBe('record'));
  it('a new key glides (from the current height if one runs)', () => {
    expect(heightStep(3, true)).toBe('glide');
    expect(heightStep(3, false)).toBe('glide');
  });
});

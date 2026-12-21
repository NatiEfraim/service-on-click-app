import { describe, expect, it } from 'vitest';
import { arrange, donutSlices, spread } from './donutLayout';

const item = (id, count) => ({ id, label: `שלב ${id}`, count, color: '#123456' });
const degrees = (items) => donutSlices(items).map((slice) => ((slice.end - slice.start) * 180) / Math.PI);
const round = (list) => list.map((n) => Math.round(n * 10) / 10);

describe('donutSlices', () => {
  it('gives every item its share of the circle, one after the other', () => {
    expect(round(degrees([item('a', 1), item('b', 2), item('c', 1)]))).toEqual([90, 180, 90]);
    const slices = donutSlices([item('a', 1), item('b', 2), item('c', 1)]);
    expect(slices.map((slice) => slice.start)).toEqual([0, slices[0].end, slices[1].end]);
    expect(slices[1]).toMatchObject({ id: 'b', label: 'שלב b', count: 2 });
  });

  it('keeps one request among many wide enough to see and click, and the circle still closes', () => {
    const wide = degrees([item('a', 1), item('b', 999), item('c', 1), item('d', 1000)]);
    expect(round([wide[0], wide[2]])).toEqual([5, 5]);
    expect(wide[1] / wide[3]).toBeCloseTo(999 / 1000);
    expect(wide.reduce((sum, n) => sum + n, 0)).toBeCloseTo(360);
  });

  it('never draws the stage with more requests thinner than the one with fewer', () => {
    // 15 of 1000 is 5.4 degrees by its share, and less than the least once the thin ones took theirs
    const items = [item('few', 15), ...Array.from({ length: 14 }, (_, i) => item(i, 1)), item('most', 971)];
    const wide = degrees(items);
    expect(wide[0]).toBeGreaterThanOrEqual(wide[1]);
    expect(wide.reduce((sum, n) => sum + n, 0)).toBeCloseTo(360);
  });

  it('gives the only item the whole circle', () => {
    expect(round(degrees([item('a', 1)]))).toEqual([360]);
  });
});

describe('spread', () => {
  it('leaves names that have room where they want to be', () => {
    expect(spread([{ at: 20, h: 16 }, { at: 80, h: 16 }], 200)).toEqual([12, 72]);
  });

  it('moves names that want the same place apart, to both sides of it', () => {
    const tops = spread([{ at: 100, h: 16 }, { at: 100, h: 16 }, { at: 100, h: 16 }], 200);
    expect(tops).toEqual([73, 92, 111]);
  });

  it('keeps all of them inside the box, the first and the last too', () => {
    expect(spread([{ at: 2, h: 16 }, { at: 4, h: 16 }], 200)[0]).toBe(0);
    const tops = spread([{ at: 190, h: 16 }, { at: 199, h: 16 }], 200);
    expect(tops[1] + 16).toBe(200);
    expect(tops[1] - tops[0]).toBeGreaterThanOrEqual(16);
  });
});

// a name of 8 px a letter, in lines of 17 px, as the browser would measure it
const heightsOf = (items) => (width, oneLine) => new Map(items.map((one) => [String(one.id), 17 * (oneLine ? 1 : Math.ceil((one.label.length * 8) / width))]));
const plan = (items, width, height) => arrange(items, { width, height, heightsOf: heightsOf(items) });

/** Every pair of names, as rectangles around the middle of the box. */
function boxes({ slices, places }, items, width, height) {
  const heights = heightsOf(items)(Infinity, true);
  return places.map(({ side, top, from }, i) => {
    const wide = slices[i].label.length * 8;
    return { left: side === 1 ? from : -from - wide, right: side === 1 ? from + wide : -from, top: top - height / 2, bottom: top - height / 2 + heights.get(String(slices[i].id)) };
  });
}

describe('arrange', () => {
  const few = [item(1, 2), item(2, 7), item(3, 4), item(4, 4)];
  // the statuses of a real day: nine large ones and eight of one to four requests
  const many = [33, 33, 33, 29, 29, 28, 26, 25, 25, 4, 3, 1, 1, 1, 1, 1, 1].map((count, i) => item(100 + i, count));

  it('keeps a simple circle in its order, from the top', () => {
    const { slices, r } = plan(few, 686, 520);
    expect(slices.map((slice) => slice.id)).toEqual([1, 2, 3, 4]);
    expect(slices[0].start).toBe(0);
    expect(r).toBe(132);
  });

  it('puts a name on the side its slice is on', () => {
    const { slices, places } = plan(many, 686, 520);
    slices.forEach((slice, i) => expect(places[i].side).toBe(Math.sin((slice.start + slice.end) / 2) >= 0 ? 1 : -1));
  });

  it.each([[686, 520], [585, 325], [550, 275]])('never lets two names cover each other, nor a name the circle, in %i x %i', (width, height) => {
    const made = plan(many, width, height);
    expect(made.slices.map((slice) => slice.id).sort()).toEqual(many.map((one) => one.id).sort());
    const all = boxes(made, many, width, height);
    all.forEach((a, i) => {
      expect(a.top).toBeGreaterThanOrEqual(-height / 2);
      expect(a.bottom).toBeLessThanOrEqual(height / 2 + 1);
      expect(Math.hypot(Math.max(a.left, 0, -a.right), Math.max(a.top, 0, -a.bottom))).toBeGreaterThan(made.r);
      all.slice(i + 1).forEach((b) => expect(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).toBe(false));
    });
  });

  it('stands the thin slices between the wide ones when their names would crowd', () => {
    const { slices } = plan(many, 550, 275);
    const thin = slices.map((slice) => slice.count <= 4);
    const inARow = Math.max(...thin.join('').split('false').map((run) => run.length / 4));
    expect(inARow).toBeLessThanOrEqual(2);
  });

  it('makes the circle smaller rather than cut a name, and cuts names only when that is not enough', () => {
    const long = many.map((one) => ({ ...one, label: 'ממתין לאישור של גורם' }));
    const measured = [];
    const heights = (width, oneLine) => { measured.push(oneLine); return heightsOf(long)(width, oneLine); };

    const full = arrange(long, { width: 540, height: 275, heightsOf: heights });
    expect(full.r).toBeLessThan(plan(few, 540, 275).r);
    expect(measured.at(-1)).toBe(false);

    const cut = arrange(long, { width: 400, height: 275, heightsOf: heights });
    expect(measured.at(-1)).toBe(true);
    expect(cut.places).toHaveLength(long.length);
  });

  it('leaves the names to a list under the circle in a narrow box, and in one that has no height yet', () => {
    expect(plan(few, 350, 500)).toBeNull();
    expect(plan(few, 600, 0)).toBeNull();
  });
});

// The geometry of Donut: the slices, and where the name of each goes around the circle.

// the circle itself is drawn in a 200 x 200 box
export const SIZE = 200;
export const OUTER = 96;
export const INNER = 58;

const FULL = Math.PI * 2;
const LEAST = FULL / 72; // 5 degrees

export function slicePath(a0, a1) {
  const c = SIZE / 2;
  const point = (r, a) => `${c + r * Math.sin(a)} ${c - r * Math.cos(a)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${point(OUTER, a0)} A ${OUTER} ${OUTER} 0 ${large} 1 ${point(OUTER, a1)} L ${point(INNER, a1)} A ${INNER} ${INNER} 0 ${large} 0 ${point(INNER, a0)} Z`;
}

/** The angle one request gets, once every share too thin to see and to click was given LEAST instead. */
function angleOfOne(items, thin = 0) {
  const angle = (FULL - thin * LEAST) / items.reduce((sum, item) => sum + item.count, 0);
  const wide = items.filter((item) => item.count * angle >= LEAST);
  return wide.length === items.length ? angle : angleOfOne(wide, thin + items.length - wide.length);
}

/** The items with where the slice of each starts and ends, one after the other around the circle, from `turn` on. */
export function donutSlices(items, turn = 0) {
  const angle = angleOfOne(items);
  let end = turn;
  return items.map((item) => {
    const start = end;
    end += Math.max(LEAST, item.count * angle);
    return { ...item, start, end };
  });
}

// pixels: the radius of the circle at most and at least, the room for a name above and below it, the least room for a name
// beside it, the narrowest and the lowest box that still has names beside the circle, from the circle to a name, between
// two names, and how far a name may move from its slice before the slices are mixed
const WIDEST = 132;
const SMALLEST = 76;
const ABOVE = 24;
const BESIDE = 104;
const NARROW = 380;
const LOW = 160;
const REACH = 16;
const GAP = 3;
const CLOSE = 26;

/**
 * Boxes one under the other, each as near as it can be to the height it wants (its middle, `at`), none over another and
 * all inside 0..height. Boxes that want the same place share the way: they move apart to both sides. Returns their tops.
 */
export function spread(boxes, height) {
  const topOf = (group) => Math.max(0, Math.min(group.wish, height - group.size));
  const groups = [];
  for (const { at, h } of boxes) {
    let group = { wish: at - h / 2, size: h, n: 1 };
    while (groups.length && topOf(groups.at(-1)) + groups.at(-1).size + GAP > topOf(group)) {
      const above = groups.pop();
      const down = above.size + GAP;
      const n = above.n + group.n;
      group = { wish: (above.wish * above.n + (group.wish - down) * group.n) / n, size: down + group.size, n };
    }
    groups.push(group);
  }
  const tops = [];
  for (const group of groups) {
    let top = topOf(group);
    for (let i = 0; i < group.n; i += 1) {
      tops.push(top);
      top += boxes[tops.length - 1].h + GAP;
    }
  }
  return tops;
}

const middle = (slice) => (slice.start + slice.end) / 2;
const sideOf = (slice) => (Math.sin(middle(slice)) >= 0 ? 1 : -1);

/** The items in an order that shares the circle among their names: the thin slices stand between the wide ones. */
function mixed(items) {
  const left = donutSlices(items).map((slice, i) => ({ item: items[i], wide: slice.end - slice.start })).sort((a, b) => b.wide - a.wide);
  const order = [];
  for (let taken = 0; left.length; ) {
    const next = taken <= (order.length * FULL) / items.length ? left.shift() : left.pop();
    taken += next.wide;
    order.push(next.item);
  }
  return order;
}

/** The names of the slices around a circle of radius r, and how far they had to move from their slices to make room. */
function placeNames(slices, heights, { width, height, r }) {
  const places = new Array(slices.length);
  const moves = [];
  let fits = true;
  for (const side of [1, -1]) {
    const mine = slices.map((slice, i) => ({ i, mid: middle(slice), h: heights.get(String(slice.id)) })).filter(({ i }) => sideOf(slices[i]) === side)
      .sort((a, b) => Math.cos(b.mid) - Math.cos(a.mid));
    const wanted = mine.map(({ mid, h }) => ({ at: height / 2 - (r + REACH) * Math.cos(mid), h }));
    const tops = spread(wanted, height);
    mine.forEach(({ i, mid, h }, k) => {
      moves.push(Math.abs(tops[k] + h / 2 - wanted[k].at));
      fits = fits && tops[k] + h <= height + 1;
      const y = tops[k] + h / 2 - height / 2;
      // a name beside the circle starts where the circle ends at that height; above or below it, right by its slice
      const level = Math.max(0, Math.abs(y) - h / 2);
      const round = level < r + 8 ? Math.sqrt((r + 8) ** 2 - level ** 2) : 0;
      const from = Math.max(round, (r + REACH) * Math.abs(Math.sin(mid))) + 4;
      const point = (reach) => [width / 2 + (r + reach) * Math.sin(mid), height / 2 - (r + reach) * Math.cos(mid)];
      places[i] = { side, top: tops[k], from, line: [point(1), point(8), [width / 2 + side * (from - 3), height / 2 + y]] };
    });
  }
  return { slices, places, fits, farthest: Math.max(0, ...moves), moved: moves.reduce((sum, n) => sum + n * n, 0) };
}

/** The items in their own order from the top, while every name stands close to its slice; else as the names move the least. */
function leastMoved(items, heights, room) {
  const upright = placeNames(donutSlices(items), heights, room);
  if (upright.fits && upright.farthest <= CLOSE) return upright;
  const order = mixed(items);
  let best = upright;
  for (let turn = 0; turn < FULL; turn += LEAST) {
    const next = placeNames(donutSlices(order, turn), heights, room);
    if (next.fits !== best.fits ? next.fits : next.moved < best.moved) best = next;
  }
  return best;
}

/**
 * A plan for a box of width x height: the radius of the circle, its slices, and for each slice the side its name is on
 * (1 = right, -1 = left), its top, how far from the middle it starts, and the line that leads to it. The circle is as large
 * as leaves room for every name in full; when even a small one does not, each name gets one line. heightsOf(width, oneLine)
 * measures the names at that width: a Map of id to height. null = too small a box, the names go under the circle.
 */
export function arrange(items, { width, height, heightsOf }) {
  if (width < NARROW || height < LOW) return null;
  const most = Math.min(WIDEST, height / 2 - ABOVE, width / 2 - REACH - BESIDE);
  const planOf = (r, oneLine) => ({ r, ...leastMoved(items, heightsOf(Math.floor(width / 2 - r - REACH - 8), oneLine), { width, height, r }) });
  for (let r = most; r >= SMALLEST; r -= 7) {
    const plan = planOf(r, false);
    if (plan.fits) return plan;
  }
  return planOf(Math.min(most, SMALLEST), true);
}

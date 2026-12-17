import { describe, expect, it } from 'vitest';
import { hiddenCount, placePopover, roleRows } from './rolesPopover';

const view = { width: 1400, height: 900 };
const cell = (top, left = 600, width = 300, height = 64) => ({ top, bottom: top + height, left, width, height });

describe('placePopover', () => {
  it('opens under the cell, centred on it, with the arrow at its middle', () => {
    const place = placePopover(cell(200), { width: 360, height: 200 }, view);
    expect(place).toEqual({ side: 'below', top: 272, left: 570, arrow: 180 });
  });

  it('opens above the cell when the window has no room below', () => {
    const place = placePopover(cell(760), { width: 360, height: 200 }, view);
    expect(place.side).toBe('above');
    expect(place.top).toBe(760 - 8 - 200);
  });

  it('stays under the cell when there is no room above either, kept inside the window', () => {
    const place = placePopover(cell(40, 600, 300, 64), { width: 360, height: 880 }, { width: 1400, height: 900 });
    expect(place.side).toBe('below');
    expect(place.top).toBeGreaterThanOrEqual(12);
  });

  it('is pushed inside the window at an edge, and the arrow still points at the cell', () => {
    const place = placePopover(cell(200, 0, 100), { width: 360, height: 200 }, view);
    expect(place.left).toBe(12);
    expect(place.arrow).toBe(38);
  });
});

describe('hiddenCount', () => {
  it('counts the chips below the visible lines', () => {
    const chips = [{ top: 0, height: 24 }, { top: 0, height: 24 }, { top: 30, height: 24 }, { top: 60, height: 24 }];
    expect(hiddenCount(chips, 26)).toBe(2);
    expect(hiddenCount(chips, 90)).toBe(0);
  });
});

describe('roleRows', () => {
  it('lists each role with all its domains, from the title rather than the short label', () => {
    expect(roleRows([
      { key: 'super', tone: 'info', label: 'מנהל מערכת', title: 'מנהל מערכת' },
      { key: 'grant:admin', tone: 'hold', label: 'מפקד מחנה: 3 תחומים', title: 'מפקד מחנה: רכב, מזון, ספר' },
      { key: 'grant:x', tone: 'acc', label: 'יוצא', title: 'יוצא: א', leaving: true },
    ])).toEqual([
      { key: 'super', tone: 'info', role: 'מנהל מערכת', domains: [] },
      { key: 'grant:admin', tone: 'hold', role: 'מפקד מחנה', domains: ['רכב', 'מזון', 'ספר'] },
    ]);
  });
});

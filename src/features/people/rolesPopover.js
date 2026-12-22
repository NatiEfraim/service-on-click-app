const GAP = 8;
const MARGIN = 12;
const ARROW_INSET = 16;

export function placePopover(anchor, size, view) {
  const below = view.height - anchor.bottom - GAP - MARGIN;
  const side = size.height <= below || anchor.top - GAP - MARGIN < size.height ? 'below' : 'above';
  const top = side === 'below' ? anchor.bottom + GAP : anchor.top - GAP - size.height;
  const centre = anchor.left + anchor.width / 2;
  const left = Math.min(Math.max(centre - size.width / 2, MARGIN), Math.max(MARGIN, view.width - MARGIN - size.width));
  const arrow = Math.min(Math.max(centre - left, ARROW_INSET), size.width - ARROW_INSET);
  return { side, top: Math.max(MARGIN, top), left, arrow };
}

export function hiddenCount(chips, clipHeight) {
  return chips.filter((chip) => chip.top + chip.height > clipHeight + 1).length;
}

export function roleRows(chips) {
  return chips
    .filter((chip) => !chip.leaving)
    .map((chip) => {
      const text = chip.title ?? chip.label ?? '';
      const at = text.indexOf(': ');
      return {
        key: chip.key,
        tone: chip.tone,
        role: at < 0 ? text : text.slice(0, at),
        domains: at < 0 ? [] : text.slice(at + 2).split(', ').filter(Boolean),
      };
    });
}

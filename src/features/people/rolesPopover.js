const GAP = 8;
const MARGIN = 12;
const ARROW_INSET = 16;

/**
 * Where the roles panel goes: under the cell (above it when the window has no room below), centred on it and kept
 * inside the window. `arrow` is the arrow's x inside the panel, so it still points at the cell when the panel is pushed.
 * anchor: the cell's rect; size: the panel's { width, height }; view: the window's { width, height }.
 */
export function placePopover(anchor, size, view) {
  const below = view.height - anchor.bottom - GAP - MARGIN;
  const side = size.height <= below || anchor.top - GAP - MARGIN < size.height ? 'below' : 'above';
  const top = side === 'below' ? anchor.bottom + GAP : anchor.top - GAP - size.height;
  const centre = anchor.left + anchor.width / 2;
  const left = Math.min(Math.max(centre - size.width / 2, MARGIN), Math.max(MARGIN, view.width - MARGIN - size.width));
  const arrow = Math.min(Math.max(centre - left, ARROW_INSET), size.width - ARROW_INSET);
  return { side, top: Math.max(MARGIN, top), left, arrow };
}

/** How many chips sit past the visible lines: a chip whose bottom is lower than the clip's height. */
export function hiddenCount(chips, clipHeight) {
  return chips.filter((chip) => chip.top + chip.height > clipHeight + 1).length;
}

/** The panel's heading over the regular own-unit roles, shown only when other units follow. */
export const OWN_UNIT = 'ביחידה של המשתמש';

/**
 * The panel's rows, one per role: its name and the full list of its domains (from the chip's title, "role: a, b"),
 * never the short "9 תחומים" of the chip itself. A chip with no domains (מנהל מערכת, a warning) is a name only.
 * `unit` is there only for a role given for one unit alone (unitRoleChips).
 */
export function roleRows(chips) {
  return chips
    .filter((chip) => !chip.leaving)
    .map((chip) => {
      const text = chip.title ?? chip.label ?? '';
      const at = text.indexOf(': ');
      return {
        key: chip.key,
        tone: chip.tone,
        ...(chip.unit ? { unit: chip.unit } : {}),
        role: at < 0 ? text : text.slice(0, at),
        domains: at < 0 ? [] : text.slice(at + 2).split(', ').filter(Boolean),
      };
    });
}

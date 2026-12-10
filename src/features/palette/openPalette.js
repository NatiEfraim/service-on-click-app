// Opens the command palette from anywhere: PaletteHost in the top bar listens.
export const PALETTE_EVENT = 'soc:palette';
export const PALETTE_SHORTCUT = 'Ctrl K';

export function openPalette() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(PALETTE_EVENT));
}

// Pure guards for the keyboard shortcuts (useHotkeys.js wires them to the document).
// Letters are read from event.code, so they work on a Hebrew layout too (J is "ח" there).

const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="combobox"], [role="listbox"]';

export function isTypingTarget(target) {
  if (!target || typeof target.closest !== 'function') return false;
  if (target.isContentEditable) return true;
  return Boolean(target.closest(TYPING));
}

export const isPaletteKey = (event) => (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && (event.code === 'KeyK' || event.key?.toLowerCase() === 'k');

export const isSlashKey = (event) => !event.shiftKey && (event.key === '/' || event.code === 'Slash');

/** A plain key (no Ctrl/Alt/Meta), pressed outside a field and with no dialog, drawer or menu over the page. */
export function canUsePlainHotkey(event, { overlayOpen = false } = {}) {
  if (event.defaultPrevented || event.isComposing || event.repeat && !/^Arrow|^Key[JK]$/.test(event.code ?? '')) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (overlayOpen) return false;
  return !isTypingTarget(event.target);
}

const LETTERS = { KeyJ: 'next', KeyK: 'prev' };

/** Which list command a key means: next / prev / open, or null. */
export function listCommand(event) {
  if (event.shiftKey) return null;
  if (event.key === 'ArrowDown') return 'next';
  if (event.key === 'ArrowUp') return 'prev';
  if (event.key === 'Enter') return 'open';
  return LETTERS[event.code] ?? null;
}

/** The next focus index for a list of `count` rows; -1 means none focused yet. */
export function stepIndex(current, direction, count) {
  if (count <= 0) return -1;
  if (current < 0 || current >= count) return direction > 0 ? 0 : count - 1;
  return Math.min(count - 1, Math.max(0, current + direction));
}

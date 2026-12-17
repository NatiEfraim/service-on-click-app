import { isTutorialMode } from '@/lib/tutorialMode';
// The unsent request form, kept in sessionStorage so a refresh does not lose it (one draft per request type).
// sessionStorage, not localStorage: it holds personal details, so it goes when the tab closes. Files are not kept.
const PREFIX = 'rq-draft:';

export function readDraft(typeId, owner) {
  try {
    const draft = JSON.parse(window.sessionStorage.getItem(PREFIX + typeId));
    return draft && draft.owner === owner ? draft : null;
  } catch {
    return null;
  }
}

/** Nothing filled in and no files means there is no draft. */
export function saveDraft(typeId, draft) {
  if (isTutorialMode()) return; // a tutorial's form is never kept
  const filled = Object.values(draft.values).some((value) => (Array.isArray(value) ? value.length > 0 : String(value ?? '') !== ''));
  if (!filled && !draft.hadFiles) return clearDraft(typeId);
  try {
    window.sessionStorage.setItem(PREFIX + typeId, JSON.stringify(draft));
  } catch {
  }
}

export function clearDraft(typeId) {
  try {
    window.sessionStorage.removeItem(PREFIX + typeId);
  } catch {
  }
}

export function clearAllDrafts() {
  try {
    for (const key of Object.keys(window.sessionStorage)) if (key.startsWith(PREFIX)) window.sessionStorage.removeItem(key);
  } catch {
  }
}

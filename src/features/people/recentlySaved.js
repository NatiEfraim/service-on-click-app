// Users whose permissions were just saved in this tab. The users table animates a row's chip change only for these,
// so a refetch that changes other rows (another admin, a renamed domain) stays still. Marks expire on their own.
const MARK_MS = 10000;
const marks = new Map();

export function markSaved(uuid, now = Date.now()) {
  marks.set(uuid, now + MARK_MS);
}

export function isFreshlySaved(uuid, now = Date.now()) {
  const until = marks.get(uuid);
  if (until === undefined) return false;
  if (until < now) {
    marks.delete(uuid);
    return false;
  }
  return true;
}

export function clearSaved(uuid) {
  marks.delete(uuid);
}

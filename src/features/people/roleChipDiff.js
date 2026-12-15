// Pure diff of a user's role chips between two renders of the users table.
// A chip is { key, tone, label, title }. The key names the slot (one per role); a chip that keeps its key but gets a
// new label counts as added, so it re-enters in place rather than leaving beside its replacement.

export function diffChips(prev, next) {
  const before = new Map(prev.map((chip) => [chip.key, chip]));
  const after = new Set(next.map((chip) => chip.key));
  return {
    added: next.filter((chip) => !before.has(chip.key) || before.get(chip.key).label !== chip.label).map((chip) => chip.key),
    removed: prev.map((chip, index) => ({ chip, index })).filter(({ chip }) => !after.has(chip.key)),
  };
}

// Merges leaving chips back in at their old place so they can fade out where they stood.
export function withLeaving(next, removed) {
  const out = next.map((chip) => ({ ...chip, leaving: false }));
  for (const { chip, index } of removed) {
    if (out.some((item) => item.key === chip.key)) continue;
    out.splice(Math.min(index, out.length), 0, { ...chip, leaving: true });
  }
  return out;
}

// Rows whose chips changed since the last seen snapshot and that pass isEligible (a save in this tab just touched
// them). Rows never seen before (first load, paging in new rows) are not changes; every visible row's snapshot is
// refreshed either way, so a change made elsewhere (another admin, a renamed domain) is absorbed silently.
export function changedRows(snapshot, rows, chipsOf, isEligible = () => true) {
  const next = new Map(snapshot);
  const changes = new Map();
  for (const row of rows) {
    const chips = chipsOf(row);
    const prev = snapshot.get(row.uuid);
    next.set(row.uuid, chips);
    if (!prev || !isEligible(row.uuid)) continue;
    const diff = diffChips(prev, chips);
    if (diff.added.length || diff.removed.length) changes.set(row.uuid, diff);
  }
  return { snapshot: next, changes };
}

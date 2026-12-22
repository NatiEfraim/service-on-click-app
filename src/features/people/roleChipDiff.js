export function diffChips(prev, next) {
  const before = new Map(prev.map((chip) => [chip.key, chip]));
  const after = new Set(next.map((chip) => chip.key));
  return {
    added: next.filter((chip) => !before.has(chip.key) || before.get(chip.key).label !== chip.label).map((chip) => chip.key),
    removed: prev.map((chip, index) => ({ chip, index })).filter(({ chip }) => !after.has(chip.key)),
  };
}

export function withLeaving(next, removed) {
  const out = next.map((chip) => ({ ...chip, leaving: false }));
  for (const { chip, index } of removed) {
    if (out.some((item) => item.key === chip.key)) continue;
    out.splice(Math.min(index, out.length), 0, { ...chip, leaving: true });
  }
  return out;
}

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

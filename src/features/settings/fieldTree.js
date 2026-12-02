export function byPosition(a, b) {
  return a.position - b.position || a.id - b.id;
}

export function buildFieldTree(fields) {
  const sorted = [...fields].sort(byPosition);
  const ids = new Set(sorted.map((field) => field.id));
  const nodes = new Map(sorted.map((field) => [field.id, { field, depth: 0, children: [] }]));

  const roots = [];
  const orphans = [];
  for (const field of sorted) {
    const node = nodes.get(field.id);
    if (field.parent_id === null) roots.push(node);
    else if (ids.has(field.parent_id)) (nodes.get(field.parent_id)).children.push(node);
    else orphans.push(field);
  }

  const setDepth = (node, depth) => {
    node.depth = depth;
    node.children.forEach((child) => setDepth(child, depth + 1));
  };
  roots.forEach((root) => setDepth(root, 0));

  return { roots, orphans };
}

export function flattenNode(node) {
  return [node, ...node.children.flatMap(flattenNode)];
}

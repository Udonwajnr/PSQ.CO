export const MAX_DEPTH = 3;

/** Categories with their place in the tree. A category is visible only if every parent is active too. */
export function buildTree(categories) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const nodes = new Map();

  function visit(id) {
    if (nodes.has(id)) return nodes.get(id);
    const category = byId.get(id);
    const parent = category.parentId && byId.has(category.parentId) ? visit(category.parentId) : null;
    const node = {
      id,
      category,
      parent,
      children: [],
      depth: parent ? parent.depth + 1 : 1,
      visible: category.active && (parent?.visible ?? true),
    };
    parent?.children.push(node);
    nodes.set(id, node);
    return node;
  }

  for (const id of byId.keys()) visit(id);
  return nodes;
}

export const withDescendants = (node) => [node, ...node.children.flatMap(withDescendants)];
export const ancestors = (node) => (node.parent ? [...ancestors(node.parent), node.parent] : []);
export const height = (node) => 1 + Math.max(0, ...node.children.map(height));

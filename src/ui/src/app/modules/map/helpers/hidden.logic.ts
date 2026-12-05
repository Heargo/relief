import type { GraphSnapshot, Node, ReadingItem } from '../../../core/models/contract';

function parentIndex(graph: GraphSnapshot): Map<string, string | null> {
  return new Map(graph.nodes.map((n) => [n.id, n.parent ?? null]));
}

/** True when `id` is one of `roots` or sits below one of them. */
function isUnder(parents: Map<string, string | null>, roots: Set<string>, id: string): boolean {
  const seen = new Set<string>();
  let cur: string | null | undefined = id;
  while (cur != null && !seen.has(cur)) {
    if (roots.has(cur)) return true;
    seen.add(cur);
    cur = parents.get(cur);
  }
  return false;
}

/** The graph without the hidden nodes, their descendants and every edge touching them. */
export function hideNodes(graph: GraphSnapshot, hidden: readonly string[]): GraphSnapshot {
  if (hidden.length === 0) return graph;
  const parents = parentIndex(graph);
  const roots = new Set(hidden.filter((id) => parents.has(id)));
  if (roots.size === 0) return graph;
  const dropped = new Set(
    graph.nodes.filter((n) => isUnder(parents, roots, n.id)).map((n) => n.id),
  );
  return {
    ...graph,
    nodes: graph.nodes.filter((n) => !dropped.has(n.id)),
    edges: graph.edges.filter((e) => !dropped.has(e.from) && !dropped.has(e.to)),
  };
}

/** The hidden nodes of the graph, in graph order, without those below another hidden node. */
export function hiddenEntries(graph: GraphSnapshot, hidden: readonly string[]): Node[] {
  const parents = parentIndex(graph);
  const roots = new Set(hidden.filter((id) => parents.has(id)));
  return graph.nodes.filter((n) => {
    if (!roots.has(n.id)) return false;
    const parent = n.parent;
    return parent == null || !isUnder(parents, roots, parent);
  });
}

/**
 * True when `id` is a hidden node or below one. The ids are hierarchical (`<parent>::<kind>:...`),
 * so a node the graph does not hold (a closed container of a subgraph) is placed by its id too.
 */
export function isHiddenNode(graph: GraphSnapshot, hidden: readonly string[], id: string): boolean {
  if (hidden.length === 0) return false;
  return isCovered(parentIndex(graph), new Set(hidden), id);
}

function isCovered(parents: Map<string, string | null>, roots: Set<string>, id: string): boolean {
  if (isUnder(parents, roots, id)) return true;
  for (const root of roots) if (id.startsWith(`${root}::`)) return true;
  return false;
}

/** The reading items in order, each flagged when it is a hidden node or below one. */
export function markHiddenReading(
  graph: GraphSnapshot,
  hidden: readonly string[],
  items: readonly ReadingItem[],
): { item: ReadingItem; hidden: boolean }[] {
  const parents = parentIndex(graph);
  const roots = new Set(hidden);
  return items.map((item) => ({
    item,
    hidden: roots.size > 0 && isCovered(parents, roots, item.id),
  }));
}

/** `hidden` without the entries that hide `id` (itself or one of its ancestors). */
export function revealFor(graph: GraphSnapshot, hidden: readonly string[], id: string): string[] {
  const parents = parentIndex(graph);
  const chain = new Set<string>();
  let cur: string | null | undefined = id;
  while (cur != null && !chain.has(cur)) {
    chain.add(cur);
    cur = parents.get(cur);
  }
  return hidden.filter((h) => !chain.has(h) && !id.startsWith(`${h}::`));
}

export function withHidden(hidden: readonly string[], id: string): string[] {
  return hidden.includes(id) ? [...hidden] : [...hidden, id];
}

export function withoutHidden(hidden: readonly string[], id: string): string[] {
  return hidden.filter((h) => h !== id);
}

export function revealAll(): string[] {
  return [];
}

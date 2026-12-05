import type { GraphSnapshot, ImpactedNode } from '../../../core/models/contract';

export type Orientation =
  { inDiff: true } | { inDiff: false; hops: number | null; relation: 'caller' | 'callee' | null };

/** Hops from `sources` along the edges, following `from -> to` (callees) or the reverse (callers). */
function distance(
  graph: GraphSnapshot,
  sources: readonly string[],
  target: string,
  forward: boolean,
): number | null {
  const next = new Map<string, string[]>();
  for (const e of graph.edges) {
    const [a, b] = forward ? [e.from, e.to] : [e.to, e.from];
    next.set(a, [...(next.get(a) ?? []), b]);
  }
  const seen = new Set(sources);
  let frontier = [...sources];
  for (let hops = 1; frontier.length > 0; hops++) {
    const following: string[] = [];
    for (const id of frontier) {
      for (const n of next.get(id) ?? []) {
        if (seen.has(n)) continue;
        if (n === target) return hops;
        seen.add(n);
        following.push(n);
      }
    }
    frontier = following;
  }
  return null;
}

/** Whether `selected` is in the diff and, if not, how far it is from the reading entry. */
export function whereAmI(
  graph: GraphSnapshot,
  diffIds: ReadonlySet<string>,
  selected: string,
  entry: string | null,
): Orientation {
  if (diffIds.has(selected)) return { inDiff: true };
  const none: Orientation = { inDiff: false, hops: null, relation: null };
  if (entry === null) return none;
  const sources = [
    entry,
    ...graph.nodes.map((n) => n.id).filter((id) => id.startsWith(`${entry}::sym:`)),
  ];
  const caller = distance(graph, sources, selected, false);
  const callee = distance(graph, sources, selected, true);
  if (caller === null && callee === null) return none;
  if (callee === null || (caller !== null && caller <= callee)) {
    return { inDiff: false, hops: caller, relation: 'caller' };
  }
  return { inDiff: false, hops: callee, relation: 'callee' };
}

/** Callers outside the diff the reviewer verified, over all of them. */
export function verifiedCallers(
  reached: readonly ImpactedNode[],
  seen: readonly string[],
): { verified: number; total: number } {
  const outside = reached.filter((r) => r.outOfDiff);
  return { verified: outside.filter((r) => seen.includes(r.node)).length, total: outside.length };
}

import type { GraphSnapshot } from '../../../core/models/contract';

/** What the map paints for the path between two nodes. */
export interface PathMarks {
  /** The steps and every box that contains one of them. */
  scope: ReadonlySet<string>;
  /** `from>to` of the nodes (and boxes) joined by two consecutive steps, both ways. */
  steps: ReadonlySet<string>;
}

export function pathMarks(graph: GraphSnapshot, steps: readonly string[]): PathMarks {
  const parents = new Map(graph.nodes.map((n) => [n.id, n.parent ?? null]));
  const lineage = (id: string): string[] => {
    const chain: string[] = [];
    for (let at: string | null = id; at; at = parents.get(at) ?? null) chain.push(at);
    return chain;
  };
  const scope = new Set<string>();
  const joined = new Set<string>();
  for (const id of steps) for (const at of lineage(id)) scope.add(at);
  for (let i = 0; i + 1 < steps.length; i++) {
    for (const a of lineage(steps[i])) {
      for (const b of lineage(steps[i + 1])) {
        if (a === b) continue;
        joined.add(`${a}>${b}`);
        joined.add(`${b}>${a}`);
      }
    }
  }
  return { scope, steps: joined };
}

/** The edge between two nodes joins two consecutive steps of the path. */
export function onPathEdge(marks: PathMarks | null, from: string, to: string): boolean {
  return !!marks && marks.steps.has(`${from}>${to}`);
}

/** The selection keeps the path: it is the node the path starts from, or one of its steps. */
export function keepsPath(
  result: { from: string; steps: readonly string[] | null } | null,
  selected: string | null,
): boolean {
  if (!result) return true;
  return selected !== null && (result.from === selected || !!result.steps?.includes(selected));
}

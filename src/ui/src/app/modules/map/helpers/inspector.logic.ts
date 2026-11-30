import type { GraphDiff, ImpactedNode } from '../../../core/models/contract';

export interface ImpactStats {
  direct: number;
  transitive: number;
  untested: number;
}

/** The three figures of the inspector, from the nodes an impact reaches. */
export function impactStats(reached: ImpactedNode[]): ImpactStats {
  return {
    direct: reached.filter((r) => r.depth === 1).length,
    transitive: reached.length,
    untested: reached.filter((r) => !r.tested).length,
  };
}

export type NodeStatusLabel = 'added' | 'removed' | 'modified' | 'moved' | 'unchanged';

export interface NodeChangeSummary {
  status: NodeStatusLabel;
  linesAdded: number;
  linesRemoved: number;
  /** Changed nodes: the node itself or the symbols it holds. */
  changes: number;
}

/** What the diff changes in a node: its own change, or the changes of the symbols it holds. */
export function nodeChangeSummary(diff: GraphDiff | null, id: string): NodeChangeSummary {
  const own = diff?.nodes.find((n) => n.id === id);
  const inside = (diff?.nodes ?? []).filter((n) => n.id.startsWith(`${id}::`));
  const all = own ? [own, ...inside] : inside;
  const counted = own ? [own] : inside;
  const linesAdded = counted.reduce((sum, n) => sum + n.linesAdded, 0);
  const linesRemoved = counted.reduce((sum, n) => sum + n.linesRemoved, 0);
  const status: NodeStatusLabel = own ? own.status : inside.length > 0 ? 'modified' : 'unchanged';
  return { status, linesAdded, linesRemoved, changes: all.length };
}

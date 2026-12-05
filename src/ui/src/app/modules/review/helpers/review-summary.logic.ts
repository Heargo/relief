import type { NodeChange, ReviewSummary } from '../../../core/models/contract';

const FILE_MARK = '::file:';
const SYM_MARK = '::sym:';

/** `repo:<name>/<rest>` of a workspace cut into the repository and the rest; null elsewhere. */
function splitRepo(text: string): { repo: string; rest: string } | null {
  const match = /^repo:([^/]+)\/(.*)$/s.exec(text);
  return match ? { repo: match[1], rest: match[2] } : null;
}

/** A file path of a workspace diff (`repo:api/src/a.ts`) as read: `api · src/a.ts`. */
export function displayPath(path: string): string {
  const split = splitRepo(path);
  return split ? `${split.repo} · ${split.rest}` : path;
}

/**
 * What the user reads for a node id: the symbol name, else the file path; in a workspace, the
 * repository first (`api · src/orders.ts`).
 */
export function nodeLabel(id: string): string {
  const split = splitRepo(id);
  if (split) return `${split.repo} · ${nodeLabel(split.rest)}`;
  const sym = id.indexOf(SYM_MARK);
  if (sym >= 0) return id.slice(sym + SYM_MARK.length);
  const file = id.indexOf(FILE_MARK);
  return file >= 0 ? id.slice(file + FILE_MARK.length) : id;
}

/** The signals of the left bar: breaking signatures, introduced violations, couplings, ignored files. */
export function signalCount(summary: ReviewSummary): number {
  return (
    summary.signatures.filter((s) => s.breaking).length +
    summary.violations.filter((v) => v.introduced).length +
    summary.couplingsAdded.length +
    summary.couplingsRemoved.length +
    summary.formatOnlyFiles.length
  );
}

export type SignalKind = 'breaking' | 'violation' | 'out-of-diff' | 'new-coupling';
export type QuietKind = 'existing-violation' | 'removed-coupling';

/** A line of "Look at first": what it is, and what a click selects (a node id, or `a → b`). */
export interface Signal<K extends string = SignalKind> {
  kind: K;
  target: string;
}

/** The signals of the summary by gravity, and the calm ones (existing violations, removed couplings) apart. */
export function rankSignals(summary: ReviewSummary): {
  ranked: Signal[];
  quiet: Signal<QuietKind>[];
} {
  const coupling = (c: { from: string; to: string }) => `${c.from} → ${c.to}`;
  const ranked: Signal[] = [
    ...summary.signatures
      .filter((s) => s.breaking)
      .map((s) => ({ kind: 'breaking' as const, target: s.node })),
    ...summary.violations
      .filter((v) => v.introduced)
      .map((v) => ({ kind: 'violation' as const, target: v.edge.from })),
    ...summary.outOfDiff.map((o) => ({ kind: 'out-of-diff' as const, target: o.node })),
    ...summary.couplingsAdded.map((c) => ({ kind: 'new-coupling' as const, target: coupling(c) })),
  ];
  const quiet: Signal<QuietKind>[] = [
    ...summary.violations
      .filter((v) => !v.introduced)
      .map((v) => ({ kind: 'existing-violation' as const, target: v.edge.from })),
    ...summary.couplingsRemoved.map((c) => ({
      kind: 'removed-coupling' as const,
      target: coupling(c),
    })),
  ];
  return { ranked, quiet };
}

/** The first `limit` signals, and the others behind "+ N more". */
export function splitSignals<T>(ranked: T[], limit = 4): { shown: T[]; rest: T[] } {
  return { shown: ranked.slice(0, limit), rest: ranked.slice(limit) };
}

/** How many changed symbols per status; files and packages do not count. */
export function symbolStatusCounts(nodes: NodeChange[]): {
  added: number;
  modified: number;
  removed: number;
  moved: number;
} {
  const counts = { added: 0, modified: 0, removed: 0, moved: 0 };
  for (const node of nodes) {
    if (node.id.includes(SYM_MARK)) counts[node.status]++;
  }
  return counts;
}

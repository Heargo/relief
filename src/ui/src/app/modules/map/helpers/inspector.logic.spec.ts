import { describe, expect, it } from 'vitest';

import type { GraphDiff, ImpactedNode, NodeChange } from '../../../core/models/contract';
import { impactStats, nodeChangeSummary } from './inspector.logic';

const FILE = 'pkg:@acme/api/billing::file:apps/api/billing/invoice.ts';
const TOTAL = `${FILE}::sym:computeTotal`;
const TAX = `${FILE}::sym:computeTax`;
const OTHER = 'pkg:@acme/api/billing::file:apps/api/billing/invoice.tsx::sym:other';

const reached = (depth: number, tested: boolean): ImpactedNode => ({
  depth,
  kind: 'calls',
  node: `n${depth}${tested}`,
  outOfDiff: false,
  tested,
  via: [],
});

const modified = (id: string, linesAdded: number, linesRemoved: number): NodeChange => ({
  id,
  status: 'modified',
  body: true,
  linesAdded,
  linesRemoved,
});

const diffOf = (nodes: NodeChange[]): GraphDiff => ({
  base: 'a'.repeat(40),
  head: 'b'.repeat(40),
  files: [],
  nodes,
  edges: [],
});

describe('impactStats', () => {
  it('counts direct callers (depth 1), all the reached nodes and the untested ones', () => {
    const stats = impactStats([
      reached(1, true),
      reached(1, false),
      reached(2, false),
      reached(3, true),
    ]);
    expect(stats).toEqual({ direct: 2, transitive: 4, untested: 2 });
  });

  it('is all zero when nothing is reached', () => {
    expect(impactStats([])).toEqual({ direct: 0, transitive: 0, untested: 0 });
  });
});

describe('nodeChangeSummary', () => {
  it('is unchanged without a diff or without a change under the node', () => {
    const none = { status: 'unchanged', linesAdded: 0, linesRemoved: 0, changes: 0 };
    expect(nodeChangeSummary(null, FILE)).toEqual(none);
    expect(nodeChangeSummary(diffOf([modified(OTHER, 4, 1)]), FILE)).toEqual(none);
  });

  it('takes the own change of the node: status and lines', () => {
    const diff = diffOf([modified(FILE, 5, 2), modified(TOTAL, 1, 1)]);
    expect(nodeChangeSummary(diff, FILE)).toEqual({
      status: 'modified',
      linesAdded: 5,
      linesRemoved: 2,
      changes: 2,
    });
  });

  it('reports an added node as added', () => {
    const added: NodeChange = { id: TOTAL, status: 'added', linesAdded: 7, linesRemoved: 0 };
    expect(nodeChangeSummary(diffOf([added]), TOTAL)).toEqual({
      status: 'added',
      linesAdded: 7,
      linesRemoved: 0,
      changes: 1,
    });
  });

  it('calls a file modified when only its symbols change, and sums their lines', () => {
    const diff = diffOf([modified(TOTAL, 3, 1), modified(TAX, 2, 4), modified(OTHER, 9, 9)]);
    expect(nodeChangeSummary(diff, FILE)).toEqual({
      status: 'modified',
      linesAdded: 5,
      linesRemoved: 5,
      changes: 2,
    });
  });
});

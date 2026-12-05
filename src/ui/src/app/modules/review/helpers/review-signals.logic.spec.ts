import { describe, expect, it } from 'vitest';

import type { NodeChange, ReviewSummary } from '../../../core/models/contract';
import { rankSignals, splitSignals, symbolStatusCounts } from './review-summary.logic';

const A = 'pkg:p::file:src/a.ts::sym:a';
const B = 'pkg:p::file:src/b.ts::sym:b';
const C = 'pkg:p::file:src/c.ts::sym:c';
const D = 'pkg:p::file:src/d.ts::sym:d';

const EMPTY: ReviewSummary = {
  addedFiles: [],
  couplingsAdded: [],
  couplingsRemoved: [],
  formatOnlyFiles: [],
  movedFiles: [],
  outOfDiff: [],
  removedFiles: [],
  signatures: [],
  violations: [],
};

const signature = (node: string, breaking: boolean): ReviewSummary['signatures'][number] => ({
  node,
  breaking,
  internal: false,
  directCallers: 1,
  transitiveCallers: 1,
  untestedCallers: 0,
});

const violation = (from: string, introduced: boolean): ReviewSummary['violations'][number] => ({
  rule: 'no-web-to-db',
  edge: { from, to: D, kind: 'imports' },
  introduced,
});

const FULL: ReviewSummary = {
  ...EMPTY,
  // Deliberately listed in the opposite order of their gravity.
  couplingsAdded: [{ from: 'apps/web', to: 'apps/api' }],
  couplingsRemoved: [{ from: 'apps/old', to: 'apps/api' }],
  outOfDiff: [{ node: C, calls: A, tested: false }],
  violations: [violation(B, true), violation(D, false)],
  signatures: [signature(D, false), signature(A, true)],
};

const nodeChange = (id: string, status: 'added' | 'removed' | 'modified' | 'moved'): NodeChange => {
  const base = { id, linesAdded: 1, linesRemoved: 0 };
  switch (status) {
    case 'added':
      return { ...base, status };
    case 'removed':
      return { ...base, status };
    case 'modified':
      return { ...base, status, body: true };
    case 'moved':
      return { ...base, status, body: false, from: 'pkg:p::file:src/old.ts::sym:x' };
  }
};

describe('rankSignals', () => {
  it('orders breaking signature, introduced violation, out-of-diff caller, new coupling', () => {
    const { ranked } = rankSignals(FULL);

    expect(ranked.map((s) => s.kind)).toEqual([
      'breaking',
      'violation',
      'out-of-diff',
      'new-coupling',
    ]);
  });

  it('points each signal at what a click selects', () => {
    const { ranked } = rankSignals(FULL);

    expect(ranked.map((s) => s.target)).toEqual([A, B, C, 'apps/web → apps/api']);
  });

  it('leaves compatible signatures out of the ranking', () => {
    const { ranked } = rankSignals({ ...EMPTY, signatures: [signature(A, false)] });

    expect(ranked).toEqual([]);
  });

  it('sets existing violations and removed couplings apart, quiet', () => {
    const { ranked, quiet } = rankSignals(FULL);

    expect(ranked.map((s) => s.kind)).not.toContain('existing-violation');
    expect(quiet.map((s) => s.kind)).toEqual(['existing-violation', 'removed-coupling']);
    expect(quiet.map((s) => s.target)).toEqual([D, 'apps/old → apps/api']);
  });

  it('keeps the order of the summary inside one gravity', () => {
    const { ranked } = rankSignals({
      ...EMPTY,
      signatures: [signature(B, true), signature(A, true)],
    });

    expect(ranked.map((s) => s.target)).toEqual([B, A]);
  });

  it('is empty for an empty summary', () => {
    expect(rankSignals(EMPTY)).toEqual({ ranked: [], quiet: [] });
  });
});

describe('splitSignals', () => {
  const six = rankSignals({
    ...EMPTY,
    signatures: [signature(A, true)],
    violations: [violation(B, true)],
    outOfDiff: [{ node: C, calls: A, tested: true }],
    couplingsAdded: [
      { from: 'm1', to: 'm2' },
      { from: 'm3', to: 'm4' },
      { from: 'm5', to: 'm6' },
    ],
  }).ranked;

  it('shows the first four and counts the others', () => {
    const { shown, rest } = splitSignals(six);

    expect(shown.map((s) => s.target)).toEqual([A, B, C, 'm1 → m2']);
    expect(rest.map((s) => s.target)).toEqual(['m3 → m4', 'm5 → m6']);
  });

  it('shows everything and no "+ N" when there are four or fewer', () => {
    const four = six.slice(0, 4);

    expect(splitSignals(four)).toEqual({ shown: four, rest: [] });
    expect(splitSignals([])).toEqual({ shown: [], rest: [] });
  });

  it('has one other for five signals', () => {
    expect(splitSignals(six.slice(0, 5)).rest).toHaveLength(1);
  });
});

describe('symbolStatusCounts', () => {
  it('counts changed symbols by status', () => {
    const nodes = [
      nodeChange(A, 'added'),
      nodeChange(B, 'added'),
      nodeChange(C, 'modified'),
      nodeChange(D, 'removed'),
      nodeChange('pkg:p::file:src/e.ts::sym:e', 'moved'),
    ];

    expect(symbolStatusCounts(nodes)).toEqual({ added: 2, modified: 1, removed: 1, moved: 1 });
  });

  it('ignores files and other non-symbol nodes', () => {
    const nodes = [
      nodeChange('pkg:p::file:src/new.ts', 'added'),
      nodeChange('pkg:p', 'modified'),
      nodeChange(A, 'modified'),
    ];

    expect(symbolStatusCounts(nodes)).toEqual({ added: 0, modified: 1, removed: 0, moved: 0 });
  });

  it('is all zero without changes', () => {
    expect(symbolStatusCounts([])).toEqual({ added: 0, modified: 0, removed: 0, moved: 0 });
  });
});

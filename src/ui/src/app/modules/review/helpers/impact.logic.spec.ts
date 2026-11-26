import { describe, expect, it } from 'vitest';

import type { GraphSnapshot, ImpactedNode, ImpactResponse } from '../../../core/models/contract';
import {
  foldedBeyond,
  groupByDepth,
  impactMarks,
  impactState,
  outlineIntensity,
  serviceCount,
} from './impact.logic';

const SEED = 'pkg:@acme/api/auth::file:apps/api/auth/session.ts::sym:SessionStore.refresh';
const SEED_SIBLING = 'pkg:@acme/api/auth::file:apps/api/auth/guard.ts::sym:requireAuth';
const BILLING = 'pkg:@acme/api/billing::file:apps/api/billing/checkout.ts::sym:postCheckout';
const BILLING_2 = 'pkg:@acme/api/billing::file:apps/api/billing/invoice.ts::sym:renderInvoice';
const WEB = 'pkg:@acme/web/checkout::file:apps/web/checkout/page.ts::sym:CheckoutPage';

const hit = (node: string, depth: number): ImpactedNode =>
  ({
    node,
    depth,
    via: [SEED],
    kind: 'calls',
    tested: true,
    outOfDiff: false,
  }) as unknown as ImpactedNode;

describe('groupByDepth', () => {
  it('groups by depth, nearest first, keeping the order inside a group', () => {
    const groups = groupByDepth([
      hit(WEB, 3),
      hit(BILLING, 2),
      hit(SEED_SIBLING, 1),
      hit(BILLING_2, 2),
    ]);
    expect(groups.map((g) => g.depth)).toEqual([1, 2, 3]);
    expect(groups[1].nodes.map((n) => n.node)).toEqual([BILLING, BILLING_2]);
  });

  it('has no group for no result', () => {
    expect(groupByDepth([])).toEqual([]);
  });
});

describe('serviceCount', () => {
  it('counts the packages reached other than the seed one', () => {
    const reached = [hit(SEED_SIBLING, 1), hit(BILLING, 1), hit(BILLING_2, 2), hit(WEB, 3)];
    expect(serviceCount(reached)).toBe(2);
  });

  it('is 0 when everything stays in the seed package', () => {
    expect(serviceCount([hit(SEED_SIBLING, 1)])).toBe(0);
  });
});

describe('impactMarks', () => {
  const node = (id: string, parent: string | null) => ({ id, parent });
  const graph = {
    nodes: [
      node('pkg:@acme/api/billing', null),
      node('pkg:@acme/api/billing::file:apps/api/billing/checkout.ts', 'pkg:@acme/api/billing'),
      node(BILLING, 'pkg:@acme/api/billing::file:apps/api/billing/checkout.ts'),
      node('pkg:@acme/api/auth', null),
      node('pkg:@acme/api/auth::file:apps/api/auth/session.ts', 'pkg:@acme/api/auth'),
      node(SEED, 'pkg:@acme/api/auth::file:apps/api/auth/session.ts'),
    ],
    edges: [],
  } as unknown as GraphSnapshot;
  const response = { reached: [hit(BILLING, 1)] } as unknown as ImpactResponse;

  it('reaches the seed and the reached nodes', () => {
    const marks = impactMarks(graph, SEED, response);
    expect([...marks.reached].sort()).toEqual([BILLING, SEED].sort());
  });

  it('scopes the reached nodes and every box that contains one', () => {
    const marks = impactMarks(graph, SEED, response);
    expect(marks.scope.has('pkg:@acme/api/billing')).toBe(true);
    expect(marks.scope.has('pkg:@acme/api/billing::file:apps/api/billing/checkout.ts')).toBe(true);
    expect(marks.scope.has('pkg:@acme/api/auth')).toBe(true);
  });

  it('counts the reached nodes of a box, not the seed', () => {
    const marks = impactMarks(graph, SEED, response);
    expect(marks.counts.get('pkg:@acme/api/billing')).toBe(1);
    expect(marks.counts.get('pkg:@acme/api/billing::file:apps/api/billing/checkout.ts')).toBe(1);
    expect(marks.counts.has('pkg:@acme/api/auth')).toBe(false);
  });
});

describe('impact depth bound (R12)', () => {
  const node = (id: string, parent: string | null) => ({ id, parent });
  const graph = {
    nodes: [
      node(SEED, null),
      node(SEED_SIBLING, null),
      node(BILLING, null),
      node(BILLING_2, null),
      node(WEB, null),
    ],
    edges: [],
  } as unknown as GraphSnapshot;
  const chain = (id: string, depth: number, via: string[]): ImpactedNode =>
    ({ node: id, depth, via, kind: 'calls', tested: true, outOfDiff: false }) as ImpactedNode;
  const response = {
    reached: [
      chain(SEED_SIBLING, 1, [SEED]),
      chain(BILLING, 1, [SEED]),
      chain(BILLING_2, 2, [SEED, BILLING]),
      chain(WEB, 3, [SEED, BILLING, BILLING_2]),
    ],
  } as unknown as ImpactResponse;

  it('marks only the direct callers (and the seed) at depth 1', () => {
    const marks = impactMarks(graph, SEED, response, 1);
    expect([...marks.reached].sort()).toEqual([SEED, SEED_SIBLING, BILLING].sort());
  });

  it('marks up to depth 2 at depth 2, up to 3 at depth 3', () => {
    expect(impactMarks(graph, SEED, response, 2).reached.size).toBe(4);
    expect(impactMarks(graph, SEED, response, 3).reached.size).toBe(5);
  });

  it('marks everything with "all", which is also the default', () => {
    expect(impactMarks(graph, SEED, response, 'all').reached.size).toBe(5);
    expect(impactMarks(graph, SEED, response).reached.size).toBe(5);
  });

  it('paints no path step to a node beyond the depth', () => {
    const marks = impactMarks(graph, SEED, response, 1);
    expect(marks.steps.has(`${SEED}>${BILLING}`)).toBe(true);
    expect(marks.steps.has(`${BILLING}>${BILLING_2}`)).toBe(false);
  });

  it('dims a node beyond the depth', () => {
    const marks = impactMarks(graph, SEED, response, 1);
    expect(impactState(marks, BILLING)).toBe('hit');
    expect(impactState(marks, WEB)).toBe('dim');
  });

  it('folds what lies beyond the depth, with the first folded depth', () => {
    expect(foldedBeyond(response.reached, 1)).toEqual({ count: 2, from: 2 });
    expect(foldedBeyond(response.reached, 2)).toEqual({ count: 1, from: 3 });
  });

  it('folds nothing at "all" or when nothing lies beyond', () => {
    expect(foldedBeyond(response.reached, 'all')).toBeNull();
    expect(foldedBeyond(response.reached, 3)).toBeNull();
  });

  it('draws the outline of a direct caller the most marked, and fainter with depth, never invisible', () => {
    const marks = impactMarks(graph, SEED, response, 'all');
    const direct = outlineIntensity(marks, BILLING);
    const second = outlineIntensity(marks, BILLING_2);
    const third = outlineIntensity(marks, WEB);
    expect(direct).toBe(1);
    expect(second).toBeLessThan(direct);
    expect(third).toBeLessThan(second);
    expect(third).toBeGreaterThan(0);
  });

  it('has no outline intensity for a node the impact does not reach', () => {
    const marks = impactMarks(graph, SEED, response, 1);
    expect(outlineIntensity(marks, WEB)).toBe(0);
  });
});

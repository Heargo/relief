import { describe, expect, it } from 'vitest';

import type { GraphSnapshot, ImpactedNode } from '../../../core/models/contract';
import { verifiedCallers, whereAmI } from './orientation.logic';

const REFRESH = 'pkg:@acme/api/auth::file:apps/api/auth/session.ts::sym:SessionStore.refresh';
const SESSION_FILE = 'pkg:@acme/api/auth::file:apps/api/auth/session.ts';
const GUARD = 'pkg:@acme/api/auth::file:apps/api/auth/guard.ts::sym:requireAuth';
const CHECKOUT = 'pkg:@acme/api/billing::file:apps/api/billing/checkout.ts::sym:postCheckout';
const RENEW = 'pkg:@acme/api/jobs::file:apps/api/jobs/renewals.ts::sym:renewSubscriptions';
const LONELY = 'pkg:@acme/api/jobs::file:apps/api/jobs/other.ts::sym:lonely';

const edge = (from: string, to: string) => ({ from, to, kind: 'calls', precision: 'exact' });

// RENEW -> CHECKOUT -> GUARD -> REFRESH (callers chain), REFRESH -> LEAF (callee).
const LEAF = 'pkg:@acme/api/auth::file:apps/api/auth/store.ts::sym:save';
const graph = {
  nodes: [REFRESH, GUARD, CHECKOUT, RENEW, LEAF, LONELY].map((id) => ({ id })),
  edges: [edge(RENEW, CHECKOUT), edge(CHECKOUT, GUARD), edge(GUARD, REFRESH), edge(REFRESH, LEAF)],
} as unknown as GraphSnapshot;
const diff = new Set([REFRESH, GUARD]);

describe('whereAmI', () => {
  it('says "in the diff" for a changed node', () => {
    expect(whereAmI(graph, diff, GUARD, REFRESH)).toEqual({ inDiff: true });
  });

  it('counts the hops of a caller outside the diff, up to the reading entry', () => {
    expect(whereAmI(graph, diff, RENEW, REFRESH)).toEqual({
      inDiff: false,
      hops: 3,
      relation: 'caller',
    });
    expect(whereAmI(graph, diff, CHECKOUT, REFRESH)).toEqual({
      inDiff: false,
      hops: 2,
      relation: 'caller',
    });
  });

  it('says "callee" when the node is called by the entry', () => {
    expect(whereAmI(graph, diff, LEAF, REFRESH)).toEqual({
      inDiff: false,
      hops: 1,
      relation: 'callee',
    });
  });

  it('measures from a file entry through its symbols', () => {
    expect(whereAmI(graph, diff, CHECKOUT, SESSION_FILE)).toEqual({
      inDiff: false,
      hops: 2,
      relation: 'caller',
    });
  });

  it('has no hop count without a reading entry or without a path to it', () => {
    expect(whereAmI(graph, diff, RENEW, null)).toEqual({
      inDiff: false,
      hops: null,
      relation: null,
    });
    expect(whereAmI(graph, diff, LONELY, REFRESH)).toEqual({
      inDiff: false,
      hops: null,
      relation: null,
    });
  });
});

const reached = (node: string, outOfDiff: boolean): ImpactedNode =>
  ({ node, depth: 1, via: [REFRESH], kind: 'calls', tested: true, outOfDiff }) as ImpactedNode;

describe('verifiedCallers', () => {
  it('counts the verified callers over the callers outside the diff', () => {
    const rows = [reached(RENEW, true), reached(CHECKOUT, true), reached(GUARD, false)];
    expect(verifiedCallers(rows, [RENEW])).toEqual({ verified: 1, total: 2 });
  });

  it('ignores verified ids that are not callers and is 0/0 with no outside caller', () => {
    expect(verifiedCallers([reached(GUARD, false)], [GUARD, LEAF])).toEqual({
      verified: 0,
      total: 0,
    });
  });
});

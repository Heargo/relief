import { describe, expect, it } from 'vitest';

import type { GraphDiff, GraphSnapshot, Node, NodeKind } from '../../../core/models/contract';
import { repoStatuses, visibleRepoIds } from './repo-scope.logic';

// K18, UI logic seam: each repository of a workspace is touched (a change in its range), linked
// (no change, an edge to a touched repository) or unlinked; the scope (touched, + linked, all)
// and the label filter (K09) say which ones the map shows, and exploring shows them all.

function node(id: string, kind: NodeKind, parent: string | null, extra: Partial<Node> = {}): Node {
  return { id, kind, subkind: 'x', parent, visibility: 'public', contentHash: 'h', ...extra };
}

const WEB_FILE = 'repo:web/pkg:w::file:src/List.ts';
const WEB_SYM = `${WEB_FILE}::sym:renderOrders`;
const API_FILE = 'repo:api/pkg:a::file:src/orders.ts';
const OPS_FILE = 'repo:ops/pkg:o::file:src/deploy.ts';

const GRAPH: GraphSnapshot = {
  commit: '3'.repeat(40),
  nodes: [
    node('repo:web', 'repo', null, { branch: 'feat/order-badge', labels: ['front'] }),
    node('repo:web/pkg:w', 'package', 'repo:web'),
    node(WEB_FILE, 'file', 'repo:web/pkg:w'),
    node(WEB_SYM, 'symbol', WEB_FILE),
    node('repo:api', 'repo', null, { branch: 'main', labels: ['back'] }),
    node('repo:api/pkg:a', 'package', 'repo:api'),
    node(API_FILE, 'file', 'repo:api/pkg:a'),
    node('repo:docs', 'repo', null, { branch: 'main', labels: [] }),
    node('repo:docs/pkg:d', 'package', 'repo:docs'),
    node('repo:ops', 'repo', null, { branch: 'main', labels: ['back'] }),
    node('repo:ops/pkg:o', 'package', 'repo:ops'),
    node(OPS_FILE, 'file', 'repo:ops/pkg:o'),
  ],
  edges: [
    { from: WEB_SYM, to: API_FILE, kind: 'imports', precision: 'resolved' },
    { from: OPS_FILE, to: 'repo:docs/pkg:d', kind: 'imports', precision: 'resolved' },
  ],
};

const DIFF: GraphDiff = {
  base: 'a'.repeat(40),
  head: 'b'.repeat(40),
  files: [],
  edges: [],
  nodes: [
    { id: WEB_FILE, status: 'modified', body: true, linesAdded: 12, linesRemoved: 3 },
    { id: 'repo:web/pkg:w::file:src/main.ts', status: 'added', linesAdded: 5, linesRemoved: 0 },
    { id: WEB_SYM, status: 'modified', body: true, linesAdded: 0, linesRemoved: 0 },
  ],
};

const status = (name: string) => repoStatuses(GRAPH, DIFF).find((r) => r.name === name)!;

describe('repoStatuses', () => {
  it('tells touched, linked and unlinked repositories, in snapshot order', () => {
    expect(repoStatuses(GRAPH, DIFF).map((r) => [r.name, r.state])).toEqual([
      ['web', 'touched'],
      ['api', 'linked'],
      ['docs', 'unlinked'],
      ['ops', 'unlinked'],
    ]);
  });

  it('counts the branch, the changed files and their lines on a touched repository', () => {
    expect(status('web')).toMatchObject({
      id: 'repo:web',
      branch: 'feat/order-badge',
      labels: ['front'],
      files: 2,
      linesAdded: 17,
      linesRemoved: 3,
    });
  });

  it('gives a linked repository the reason: edge kind, touched repository and its symbols', () => {
    expect(status('api').links).toEqual([
      { kind: 'imports', repo: 'web', symbols: ['renderOrders'] },
    ]);
  });

  it('does not link two repositories that are both untouched', () => {
    expect(status('docs').links).toEqual([]);
    expect(status('ops').state).toBe('unlinked');
  });

  it('calls every repository unlinked when there is no diff', () => {
    expect(repoStatuses(GRAPH, null).map((r) => r.state)).toEqual([
      'unlinked',
      'unlinked',
      'unlinked',
      'unlinked',
    ]);
  });

  it('finds nothing on a single repository', () => {
    expect(
      repoStatuses({ commit: 'c', nodes: [node('pkg:x', 'repo', null)], edges: [] }, DIFF),
    ).toEqual([]);
  });
});

describe('visibleRepoIds', () => {
  const statuses = repoStatuses(GRAPH, DIFF);
  const shown = (scope: 'touched' | 'linked' | 'all', labels: string[] = [], review = true) =>
    [...visibleRepoIds(statuses, { scope, labels, review })].sort();

  it('shows the touched repositories only', () => {
    expect(shown('touched')).toEqual(['repo:web']);
  });

  it('adds the linked ones with "+ linked"', () => {
    expect(shown('linked')).toEqual(['repo:api', 'repo:web']);
  });

  it('shows all of them with "All"', () => {
    expect(shown('all')).toEqual(['repo:api', 'repo:docs', 'repo:ops', 'repo:web']);
  });

  it('shows all of them when exploring, whatever the scope', () => {
    expect(shown('touched', [], false)).toEqual(['repo:api', 'repo:docs', 'repo:ops', 'repo:web']);
  });

  it('combines the scope with the labels', () => {
    expect(shown('linked', ['back'])).toEqual(['repo:api']);
    expect(shown('all', ['back'])).toEqual(['repo:api', 'repo:ops']);
    expect(shown('touched', ['back'])).toEqual([]);
  });

  it('applies the labels when exploring too', () => {
    expect(shown('touched', ['front'], false)).toEqual(['repo:web']);
  });
});

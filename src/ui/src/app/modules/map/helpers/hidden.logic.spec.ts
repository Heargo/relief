import { describe, expect, it } from 'vitest';

import type { Edge, GraphSnapshot, Node, ReadingItem } from '../../../core/models/contract';
import {
  hiddenEntries,
  hideNodes,
  markHiddenReading,
  revealAll,
  revealFor,
  withHidden,
  withoutHidden,
} from './hidden.logic';

// API expected (ticket U27), all pure, nothing mutated:
//   hideNodes(graph, hidden: string[]): GraphSnapshot - drops the hidden nodes, all their
//     descendants (through `parent`) and every edge with one end among the dropped nodes; the graph
//     is returned as it is when `hidden` is empty or matches nothing.
//   hiddenEntries(graph, hidden): Node[] - the hidden nodes that exist in the graph (stale ids are
//     ignored), in graph order, without those already below another hidden node.
//   markHiddenReading(graph, hidden, items): { item: ReadingItem; hidden: boolean }[] - same order
//     as `items`, `hidden` is true when the item is a hidden node or below one (it stays in the list).
//   revealFor(graph, hidden, id): string[] - `hidden` without the entries that hide `id` (the node
//     itself or one of its ancestors); the others stay.
//   withHidden(hidden, id) / withoutHidden(hidden, id): string[] - add (no duplicate) / remove one id.
//   revealAll(): string[] - the empty list ("Show all").

function node(id: string, kind: Node['kind'], parent: string | null): Node {
  return { id, kind, subkind: '', parent, visibility: 'public', contentHash: '' } as Node;
}

function edge(from: string, to: string): Edge {
  return { from, to, kind: 'imports', precision: 'resolved' } as Edge;
}

const DB = 'pkg:@acme/db';
const DB_FILE = 'pkg:@acme/db::file:src/client.ts';
const DB_SYM = 'pkg:@acme/db::file:src/client.ts::sym:connect';
const API = 'pkg:@acme/api';
const API_FILE = 'pkg:@acme/api::file:src/server.ts';
const AUTH_FILE = 'pkg:@acme/api::file:src/auth.ts';

const GRAPH: GraphSnapshot = {
  commit: 'c1',
  nodes: [
    node('pkg:repo', 'repo', null),
    node(DB, 'package', 'pkg:repo'),
    node(DB_FILE, 'file', DB),
    node(DB_SYM, 'symbol', DB_FILE),
    node(API, 'package', 'pkg:repo'),
    node(API_FILE, 'file', API),
    node(AUTH_FILE, 'file', API),
  ],
  edges: [
    edge(API_FILE, DB_FILE),
    edge(API_FILE, DB_SYM),
    edge(DB_FILE, AUTH_FILE),
    edge(API_FILE, AUTH_FILE),
  ],
};

describe('hideNodes', () => {
  it('drops the node, its descendants and every edge touching them', () => {
    const result = hideNodes(GRAPH, [DB]);
    expect(result.nodes.map((n) => n.id)).toEqual(['pkg:repo', API, API_FILE, AUTH_FILE]);
    expect(result.edges).toEqual([edge(API_FILE, AUTH_FILE)]);
    expect(result.commit).toBe('c1');
  });

  it('hides a file without its siblings', () => {
    const result = hideNodes(GRAPH, [AUTH_FILE]);
    expect(result.nodes.map((n) => n.id)).not.toContain(AUTH_FILE);
    expect(result.nodes.map((n) => n.id)).toContain(API_FILE);
    expect(result.edges).toEqual([edge(API_FILE, DB_FILE), edge(API_FILE, DB_SYM)]);
  });

  it('returns the graph as it is when nothing is hidden or the ids are stale', () => {
    expect(hideNodes(GRAPH, [])).toBe(GRAPH);
    expect(hideNodes(GRAPH, ['pkg:gone'])).toBe(GRAPH);
  });

  it('does not mutate its input', () => {
    const before = JSON.stringify(GRAPH);
    hideNodes(GRAPH, [DB, API_FILE]);
    expect(JSON.stringify(GRAPH)).toBe(before);
  });
});

describe('hiddenEntries', () => {
  it('lists the hidden nodes of the graph in graph order, without the stale ones', () => {
    const entries = hiddenEntries(GRAPH, [AUTH_FILE, 'pkg:gone', DB]);
    expect(entries.map((n) => n.id)).toEqual([DB, AUTH_FILE]);
  });

  it('leaves out a node already below another hidden node', () => {
    expect(hiddenEntries(GRAPH, [DB_FILE, DB]).map((n) => n.id)).toEqual([DB]);
  });
});

describe('markHiddenReading', () => {
  const items = [API_FILE, DB_FILE, DB_SYM].map((id) => ({ id, reasons: [] }) as ReadingItem);

  it('keeps every item, in order, and marks those in a hidden node', () => {
    const marked = markHiddenReading(GRAPH, [DB], items);
    expect(marked.map((m) => m.item.id)).toEqual([API_FILE, DB_FILE, DB_SYM]);
    expect(marked.map((m) => m.hidden)).toEqual([false, true, true]);
  });

  it('marks nothing without hidden nodes', () => {
    expect(markHiddenReading(GRAPH, [], items).every((m) => !m.hidden)).toBe(true);
  });
});

describe('revealFor', () => {
  it('drops the hidden ancestor of the selected node and keeps the other hidden nodes', () => {
    expect(revealFor(GRAPH, [DB, AUTH_FILE], DB_SYM)).toEqual([AUTH_FILE]);
  });

  it('drops the node itself when it is hidden', () => {
    expect(revealFor(GRAPH, [DB, AUTH_FILE], AUTH_FILE)).toEqual([DB]);
  });

  it('changes nothing for a node that is not hidden', () => {
    expect(revealFor(GRAPH, [DB], API_FILE)).toEqual([DB]);
  });
});

describe('withHidden / withoutHidden / revealAll', () => {
  it('adds an id once and removes it', () => {
    expect(withHidden([DB], API_FILE)).toEqual([DB, API_FILE]);
    expect(withHidden([DB], DB)).toEqual([DB]);
    expect(withoutHidden([DB, API_FILE], DB)).toEqual([API_FILE]);
  });

  it('shows everything again', () => {
    expect(revealAll()).toEqual([]);
  });
});

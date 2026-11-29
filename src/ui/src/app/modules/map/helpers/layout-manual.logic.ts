import type { GraphSnapshot } from '../../../core/models/contract';
import {
  groupChildren,
  ManualChildOrder,
  rankOf,
  type LaidOutNode,
  type MapLayout,
  type Rect,
} from './layout.logic';
import type { SiblingRect } from './layout-drag.logic';
import { isWorkspaceRepo } from './repo-level.logic';

/** The order chosen by hand, as stored in `view.json`: container id -> its children ids. */
export type ManualOrder = Record<string, string[]>;

/** The key of a container in a `ChildOrder`: `null` for the top level (the repo node). */
function containerKey(graph: GraphSnapshot, id: string): string | null | undefined {
  const node = graph.nodes.find((n) => n.id === id);
  if (!node) return undefined;
  return node.kind === 'repo' && !isWorkspaceRepo(node) ? null : id;
}

function ordered(graph: GraphSnapshot, manual: ManualOrder): Map<string | null, string[][]> {
  const input = groupChildren(graph);
  const result = new Map<string | null, string[][]>();
  for (const [parent, ids] of Object.entries(manual)) {
    const key = containerKey(graph, parent);
    if (key === undefined) continue;
    const container = graph.nodes.find((n) => n.id === parent);
    // Loose files of a container are not part of the order (they come last), except in a module.
    const children = (key === null ? input.rootNodes : (input.childrenOf.get(key) ?? []))
      .filter((n) =>
        key === null ? rankOf(n.kind) !== 2 : n.kind !== 'file' || container?.kind === 'module',
      )
      .map((n) => n.id);
    const known = new Set(children);
    const given = [...new Set(ids)].filter((id) => known.has(id));
    const placed = new Set(given);
    result.set(key, [given, children.filter((id) => !placed.has(id))]);
  }
  return result;
}

/** The manual order as a `ChildOrder`: full lists, unknown ids dropped, missing children last. */
export function manualChildOrder(graph: GraphSnapshot, manual: ManualOrder): ManualChildOrder {
  const lists = [...ordered(graph, manual)].map(
    ([key, [given, missing]]): [string | null, string[]] => [key, [...given, ...missing]],
  );
  return new ManualChildOrder(lists, new Set(lists.map(([key]) => key)));
}

/** The children an ordered container does not list yet: they are new (the "new" chip). */
export function newNodeIds(graph: GraphSnapshot, manual: ManualOrder): Set<string> {
  const out = new Set<string>();
  for (const [, missing] of ordered(graph, manual).values()) for (const id of missing) out.add(id);
  return out;
}

/** The siblings a box can be dragged among, and the container that holds them. */
export interface DragTarget {
  /** The container id, null for the top level. */
  parent: string | null;
  container: Rect;
  siblings: SiblingRect[];
}

/** Space left around the boxes of the top level that still counts as inside the map. */
const ROOT_MARGIN = 80;

/** The children of `parent` (null: the top level) that take part in an order. */
function orderableChildren(layout: MapLayout, parent: string | null): LaidOutNode[] {
  const ids = parent === null ? layout.roots : (layout.nodes.get(parent)?.children ?? []);
  const kind = parent === null ? null : layout.nodes.get(parent)?.kind;
  return ids
    .map((id) => layout.nodes.get(id))
    .filter((n): n is LaidOutNode => n !== undefined)
    .filter((n) =>
      parent === null
        ? rankOf(n.kind) !== 2
        : n.kind !== 'symbol' && n.kind !== 'external' && (n.kind !== 'file' || kind === 'module'),
    );
}

/** Where `id` can be dragged: among its orderable siblings, null for a symbol or a lone box. */
export function dragTarget(layout: MapLayout, id: string): DragTarget | null {
  const node = layout.nodes.get(id);
  if (!node || node.kind === 'symbol' || node.kind === 'external' || node.kind === 'repo')
    return null;
  const siblings = orderableChildren(layout, node.parent);
  if (siblings.length < 2 || !siblings.some((s) => s.id === id)) return null;
  const parent = node.parent === null ? undefined : layout.nodes.get(node.parent);
  const b = layout.bounds;
  const container = parent
    ? { x: parent.x, y: parent.y, w: parent.w, h: parent.h }
    : {
        x: b.x - ROOT_MARGIN,
        y: b.y - ROOT_MARGIN,
        w: b.w + 2 * ROOT_MARGIN,
        h: b.h + 2 * ROOT_MARGIN,
      };
  return {
    parent: node.parent,
    container,
    siblings: siblings.map(({ id: sid, x, y, w, h }) => ({ id: sid, x, y, w, h })),
  };
}

/**
 * The order of every container as the layout shows it, with the children of `parent` in `order`
 * (the ones that are not part of an order keep their place, last). Laying out with it changes
 * nothing but that container.
 */
export function orderWithSlot(
  layout: MapLayout,
  parent: string | null,
  order: readonly string[],
): ManualChildOrder {
  const entries = new Map<string | null, string[]>();
  entries.set(null, [...layout.roots]);
  for (const node of layout.nodes.values()) entries.set(node.id, [...node.children]);
  const rest = (entries.get(parent) ?? []).filter((id) => !order.includes(id));
  entries.set(parent, [...order, ...rest]);
  return new ManualChildOrder(entries, new Set([parent]));
}

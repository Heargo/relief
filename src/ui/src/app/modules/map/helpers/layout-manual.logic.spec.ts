import { describe, expect, it } from 'vitest';

import type { SnapshotResponse } from '../../../core/models/contract';
import acmeShop from '../../../../testing/fixtures/acme-shop.snapshot.json';
import { computeLayouts } from './layout-compute.logic';
import { layoutGraph } from './layout.logic';
import { manualChildOrder, newNodeIds } from './layout-manual.logic';

// U28, seam 2: the order chosen by hand (`view.json` `order`: parent id -> children ids) is a
// constraint of the layout. The repo node `pkg:acme` holds the top-level boxes.
const GRAPH = (acmeShop as unknown as SnapshotResponse).graph;
const REPO = 'pkg:acme';
const API = 'pkg:@acme/api';
const WEB = 'pkg:@acme/web';
const DB = 'pkg:@acme/db';
const SHARED = 'pkg:@acme/shared';
const MODULES = ['pkg:@acme/api/routes', 'pkg:@acme/api/jobs', 'pkg:@acme/api/billing'];

function rects(layout: ReturnType<typeof layoutGraph>, ids: string[]) {
  return ids.map((id) => {
    const n = layout.nodes.get(id);
    if (!n) throw new Error(`no node ${id}`);
    return n;
  });
}

describe('manualChildOrder', () => {
  it('maps the repo node to the top level (key null) and keeps the given order', () => {
    const order = manualChildOrder(GRAPH, { [REPO]: [WEB, API, SHARED, DB] });
    expect(order.get(null)?.slice(0, 4)).toEqual([WEB, API, SHARED, DB]);
  });

  it('ignores an unknown id', () => {
    const order = manualChildOrder(GRAPH, { [API]: ['pkg:@acme/api/ghost', ...MODULES] });
    expect(order.get(API)).toEqual([...MODULES, 'pkg:@acme/api/auth']);
  });

  it('puts a child missing from the list at the end', () => {
    const order = manualChildOrder(GRAPH, { [API]: [MODULES[0]] });
    const list = order.get(API) ?? [];
    expect(list[0]).toBe(MODULES[0]);
    expect(list).toHaveLength(4);
    expect(new Set(list)).toEqual(new Set([...MODULES, 'pkg:@acme/api/auth']));
  });

  it('leaves the other containers out: they stay automatic', () => {
    const order = manualChildOrder(GRAPH, { [API]: MODULES });
    expect(order.has('pkg:@acme/web')).toBe(false);
    expect(order.has(null)).toBe(false);
  });
});

describe('newNodeIds', () => {
  it('lists the children missing from an ordered container (the "new" chip)', () => {
    expect(newNodeIds(GRAPH, { [API]: [MODULES[0], MODULES[1]] })).toEqual(
      new Set([MODULES[2], 'pkg:@acme/api/auth']),
    );
  });

  it('is empty when the list is complete, or when the container is not ordered', () => {
    expect(newNodeIds(GRAPH, { [API]: [...MODULES, 'pkg:@acme/api/auth'] }).size).toBe(0);
    expect(newNodeIds(GRAPH, {}).size).toBe(0);
  });

  it('ignores unknown ids', () => {
    const all = [...MODULES, 'pkg:@acme/api/auth'];
    expect(newNodeIds(GRAPH, { [API]: ['pkg:@acme/api/ghost', ...all] }).size).toBe(0);
  });
});

describe('layoutGraph with a manual order', () => {
  it('places the children of an ordered container in the given order, left to right', () => {
    const order = manualChildOrder(GRAPH, { [API]: MODULES });
    const layout = layoutGraph(GRAPH, order);
    const placed = rects(layout, MODULES);
    // 2 columns grid (4 modules): reading order is row by row
    expect(placed[0].y).toBeLessThanOrEqual(placed[1].y);
    expect(placed[0].x).toBeLessThan(placed[1].x);
    expect(placed[2].y).toBeGreaterThanOrEqual(placed[1].y);
  });

  it('puts a box moved to the front before the others, at the top left of its container', () => {
    const layout = layoutGraph(GRAPH, manualChildOrder(GRAPH, { [REPO]: [WEB, API, DB, SHARED] }));
    expect(layout.roots.slice(0, 4)).toEqual([WEB, API, DB, SHARED]);
    const [web, api] = rects(layout, [WEB, API]);
    expect(web.x).toBeLessThan(api.x);
  });

  it('never overlaps two boxes', () => {
    const layout = layoutGraph(
      GRAPH,
      manualChildOrder(GRAPH, { [REPO]: [WEB, API], [API]: MODULES }),
    );
    const all = [...layout.nodes.values()];
    for (const a of all) {
      for (const b of all) {
        if (a.id >= b.id || a.parent !== b.parent) continue;
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart, `${a.id} overlaps ${b.id}`).toBe(true);
      }
    }
  });
});

describe('computeLayouts with a manual order', () => {
  it('follows the manual order in both layouts and keeps the other containers automatic', () => {
    const manual = { [REPO]: [WEB, API, DB, SHARED] };
    const layouts = computeLayouts(GRAPH, manual);
    for (const layout of [layouts.optimized, layouts.raw]) {
      expect(layout.roots.slice(0, 4)).toEqual([WEB, API, DB, SHARED]);
    }
    const auto = computeLayouts(GRAPH);
    const mods = (l: typeof auto.optimized) =>
      rects(l, ['pkg:@acme/web/components', 'pkg:@acme/web/hooks']).map((n) => [
        n.x - (l.nodes.get(WEB)?.x ?? 0),
        n.y - (l.nodes.get(WEB)?.y ?? 0),
      ]);
    expect(mods(layouts.optimized)).toEqual(mods(auto.optimized));
  });

  it('is the automatic layout without a manual order', () => {
    expect(computeLayouts(GRAPH, {})).toEqual(computeLayouts(GRAPH));
  });
});

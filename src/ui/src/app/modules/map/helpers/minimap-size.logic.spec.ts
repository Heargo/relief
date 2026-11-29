import { describe, expect, it } from 'vitest';

import type { LaidOutNode, MapLayout } from './layout.logic';
import { minimapDots, minimapSize, minimapTransform } from './minimap.logic';

describe('minimapSize', () => {
  it('holds the bounds exactly, within the box, keeping the ratio', () => {
    expect(minimapSize({ x: 0, y: 0, w: 1000, h: 500 }, { width: 200, height: 140 })).toEqual({
      width: 200,
      height: 100,
    });
    expect(minimapSize({ x: 5, y: 5, w: 100, h: 400 }, { width: 200, height: 140 })).toEqual({
      width: 35,
      height: 140,
    });
  });

  it('is empty for empty bounds', () => {
    expect(minimapSize({ x: 0, y: 0, w: 0, h: 0 }, { width: 200, height: 140 })).toEqual({
      width: 0,
      height: 0,
    });
  });
});

describe('minimapDots, moved nodes', () => {
  const FILE = 'pkg:a::file:src/a.ts';
  const node: LaidOutNode = {
    id: FILE,
    kind: 'file',
    parent: null,
    children: [],
    x: 0,
    y: 0,
    w: 10,
    h: 10,
  };
  const layout: MapLayout = {
    roots: [FILE],
    bounds: { x: 0, y: 0, w: 100, h: 100 },
    nodes: new Map([[FILE, node]]),
  };
  const t = minimapTransform(layout.bounds, { width: 100, height: 100 });

  it('falls back to the modified colour when there is none for moved', () => {
    const dots = minimapDots(
      layout,
      { statuses: new Map([[FILE, 'moved']]), colors: { modified: '#bf8700' } },
      t,
    );
    expect(dots).toEqual([{ id: FILE, x: 5, y: 5, color: '#bf8700' }]);
  });

  it('uses the moved colour when there is one', () => {
    const dots = minimapDots(
      layout,
      { statuses: new Map([[FILE, 'moved']]), colors: { modified: '#bf8700', moved: '#00f' } },
      t,
    );
    expect(dots[0].color).toBe('#00f');
  });
});

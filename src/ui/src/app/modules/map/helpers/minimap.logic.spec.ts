import { describe, expect, it } from 'vitest';

import type { LaidOutNode, MapLayout } from './layout.logic';
import {
  minimapBlocks,
  minimapDots,
  minimapFrame,
  minimapPointToCenter,
  minimapTransform,
} from './minimap.logic';

// API expected (ticket U26), all pure:
//   minimapTransform(bounds: Rect, size: {width, height}): { scale, offsetX, offsetY } - the layout
//     bounds fitted in the minimap, aspect ratio kept, centred: `mini = world * scale + offset`
//     (bounds.x / bounds.y included).
//   minimapBlocks(layout, transform): { id, kind, x, y, w, h }[] - systems (repo, workspace, service,
//     package) and modules in minimap pixels; files, symbols and externals are left out.
//   minimapFrame(camera, viewport, transform): { x, y, w, h } - the part of the world the camera
//     shows, in minimap pixels.
//   minimapPointToCenter(point, bounds, transform): { x, y } - the world point under a minimap point,
//     clamped to the layout bounds: the new centre of the camera.
//   minimapDots(layout, marks, transform): { id, x, y, color }[] - one dot at the centre of each
//     laid out node that is changed (colour of its status) or, when `reached` is given, reached by
//     the impact (colour `impact`); ids absent from the layout are ignored.

const BOUNDS = { x: 0, y: 0, w: 1000, h: 500 };
const SIZE = { width: 200, height: 200 };

function laid(
  id: string,
  kind: LaidOutNode['kind'],
  parent: string | null,
  x: number,
  y: number,
  w: number,
  h: number,
): LaidOutNode {
  return { id, kind, parent, children: [], x, y, w, h };
}

const API = 'pkg:@acme/api';
const API_MOD = 'pkg:@acme/api::mod:src';
const API_FILE = 'pkg:@acme/api::file:src/server.ts';
const API_SYM = 'pkg:@acme/api::file:src/server.ts::sym:serve';
const DB = 'pkg:@acme/db';
const DB_FILE = 'pkg:@acme/db::file:src/client.ts';

const LAYOUT: MapLayout = {
  roots: [API, DB],
  bounds: BOUNDS,
  nodes: new Map([
    [API, laid(API, 'package', null, 0, 0, 600, 500)],
    [API_MOD, laid(API_MOD, 'module', API, 100, 100, 300, 200)],
    [API_FILE, laid(API_FILE, 'file', API_MOD, 150, 150, 100, 50)],
    [API_SYM, laid(API_SYM, 'symbol', API_FILE, 160, 180, 40, 10)],
    [DB, laid(DB, 'package', null, 700, 0, 300, 500)],
    [DB_FILE, laid(DB_FILE, 'file', DB, 750, 100, 100, 100)],
  ]),
};

const T = minimapTransform(BOUNDS, SIZE);

describe('minimapTransform', () => {
  it('fits the bounds in the minimap, keeping the ratio, centred', () => {
    expect(T).toEqual({ scale: 0.2, offsetX: 0, offsetY: 50 });
  });

  it('takes the origin of the bounds into account', () => {
    expect(minimapTransform({ x: -100, y: 200, w: 400, h: 800 }, SIZE)).toEqual({
      scale: 0.25,
      offsetX: 75,
      offsetY: -50,
    });
  });
});

describe('minimapBlocks', () => {
  it('lists the systems and modules in minimap pixels, nothing below', () => {
    expect(minimapBlocks(LAYOUT, T)).toEqual([
      { id: API, kind: 'package', x: 0, y: 50, w: 120, h: 100 },
      { id: API_MOD, kind: 'module', x: 20, y: 70, w: 60, h: 40 },
      { id: DB, kind: 'package', x: 140, y: 50, w: 60, h: 100 },
    ]);
  });
});

describe('minimapFrame', () => {
  it('is the world seen by the camera, in minimap pixels', () => {
    // viewport 400 x 200 at scale 1 with tx -100, ty -50: world (100, 50) to (500, 250)
    const frame = minimapFrame({ scale: 1, tx: -100, ty: -50 }, { width: 400, height: 200 }, T);
    expect(frame).toEqual({ x: 20, y: 60, w: 80, h: 40 });
  });

  it('grows when the camera zooms out', () => {
    // scale 0.5: the same viewport shows 800 x 400 world units from (0, 0)
    const frame = minimapFrame({ scale: 0.5, tx: 0, ty: 0 }, { width: 400, height: 200 }, T);
    expect(frame).toEqual({ x: 0, y: 50, w: 160, h: 80 });
  });

  it('follows a pan: moving the camera by -50 px moves the frame by 10 px', () => {
    const before = minimapFrame({ scale: 1, tx: 0, ty: 0 }, { width: 400, height: 200 }, T);
    const after = minimapFrame({ scale: 1, tx: -50, ty: 0 }, { width: 400, height: 200 }, T);
    expect(after.x - before.x).toBe(10);
    expect(after.y).toBe(before.y);
    expect(after.w).toBe(before.w);
  });
});

describe('minimapPointToCenter', () => {
  it('gives the world point under the clicked minimap point', () => {
    expect(minimapPointToCenter({ x: 100, y: 100 }, BOUNDS, T)).toEqual({ x: 500, y: 250 });
  });

  it('is the inverse of the transform', () => {
    expect(minimapPointToCenter({ x: 20, y: 70 }, BOUNDS, T)).toEqual({ x: 100, y: 100 });
  });

  it('clamps a click outside the content to the layout bounds', () => {
    expect(minimapPointToCenter({ x: 10, y: 0 }, BOUNDS, T)).toEqual({ x: 50, y: 0 });
    expect(minimapPointToCenter({ x: 200, y: 200 }, BOUNDS, T)).toEqual({ x: 1000, y: 500 });
  });
});

describe('minimapDots', () => {
  const COLORS = { added: '#2da44e', removed: '#cf222e', modified: '#bf8700', impact: '#8250df' };

  it('puts a dot of the status colour at the centre of each changed node', () => {
    const dots = minimapDots(
      LAYOUT,
      {
        statuses: new Map([
          [API_FILE, 'modified'],
          [DB_FILE, 'added'],
        ]),
        colors: COLORS,
      },
      T,
    );
    expect(dots).toEqual([
      { id: API_FILE, x: 40, y: 50 + 35, color: '#bf8700' },
      { id: DB_FILE, x: 160, y: 50 + 30, color: '#2da44e' },
    ]);
  });

  it('adds the nodes reached by the impact in the impact colour', () => {
    const dots = minimapDots(
      LAYOUT,
      {
        statuses: new Map([[DB_FILE, 'added']]),
        reached: new Set([API_SYM]),
        colors: COLORS,
      },
      T,
    );
    expect(dots).toContainEqual({ id: API_SYM, x: 36, y: 50 + 37, color: '#8250df' });
    expect(dots).toContainEqual({ id: DB_FILE, x: 160, y: 80, color: '#2da44e' });
    expect(dots).toHaveLength(2);
  });

  it('ignores ids that are not laid out and draws no dot without changes', () => {
    expect(minimapDots(LAYOUT, { statuses: new Map(), colors: COLORS }, T)).toEqual([]);
    expect(
      minimapDots(
        LAYOUT,
        { statuses: new Map([['pkg:@acme/gone', 'removed']]), colors: COLORS },
        T,
      ),
    ).toEqual([]);
  });
});

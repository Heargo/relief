import { describe, expect, it } from 'vitest';

import { placeWindow } from './detached-geometry.logic';

// N11, logic seam: where a detached panel window reopens. The remembered geometry is kept while
// the screen it was on still exists; otherwise only the size is kept and the window opens on the
// main screen (no position).

const MAIN = { x: 0, y: 0, width: 1920, height: 1080 };
const SECOND = { x: 1920, y: 0, width: 2560, height: 1440 };

describe('placeWindow', () => {
  it('has nothing to restore without a remembered geometry', () => {
    expect(placeWindow(null, [MAIN])).toBeNull();
  });

  it('keeps a geometry that lies on a screen', () => {
    const saved = { x: 100, y: 80, width: 700, height: 900 };
    expect(placeWindow(saved, [MAIN])).toEqual(saved);
  });

  it('keeps a geometry on the second screen while that screen is there', () => {
    const saved = { x: 2200, y: 100, width: 800, height: 900 };
    expect(placeWindow(saved, [MAIN, SECOND])).toEqual(saved);
  });

  it('keeps a geometry that only partly overlaps a screen', () => {
    const saved = { x: 1800, y: 50, width: 800, height: 900 };
    expect(placeWindow(saved, [MAIN])).toEqual(saved);
  });

  it('keeps only the size, without position, when the screen has disappeared', () => {
    const saved = { x: 2200, y: 100, width: 800, height: 900 };
    expect(placeWindow(saved, [MAIN])).toEqual({ width: 800, height: 900 });
  });
});

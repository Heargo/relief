import { describe, expect, it } from 'vitest';

import { DRAG_THRESHOLD, dragStarted, dropSlot } from './layout-drag.logic';

// U28, seam 2: dragging a box by its header among its siblings. World or screen units, whatever:
// the helper only compares the pointer with the rectangles.
describe('dragStarted', () => {
  it('needs 6 px of movement', () => {
    expect(DRAG_THRESHOLD).toBe(6);
    expect(dragStarted({ x: 100, y: 100 }, { x: 100, y: 100 })).toBe(false);
    expect(dragStarted({ x: 100, y: 100 }, { x: 103, y: 104 })).toBe(false);
    expect(dragStarted({ x: 100, y: 100 }, { x: 106, y: 100 })).toBe(true);
    expect(dragStarted({ x: 100, y: 100 }, { x: 100, y: 93 })).toBe(true);
  });
});

// a container 0..700 x 0..300, three siblings in a row, then one on a second row
const CONTAINER = { x: 0, y: 0, w: 700, h: 300 };
const A = { id: 'a', x: 10, y: 10, w: 200, h: 100 };
const B = { id: 'b', x: 230, y: 10, w: 200, h: 100 };
const C = { id: 'c', x: 450, y: 10, w: 200, h: 100 };
const D = { id: 'd', x: 10, y: 150, w: 200, h: 100 };
const SIBLINGS = [A, B, C, D];

describe('dropSlot', () => {
  it('keeps the order when the pointer is still over the box', () => {
    const slot = dropSlot(SIBLINGS, 'b', { x: 330, y: 40 }, CONTAINER);
    expect(slot).toEqual({ inside: true, order: ['a', 'b', 'c', 'd'], index: 1 });
  });

  it('puts the box before a sibling when the pointer is on its left half', () => {
    expect(dropSlot(SIBLINGS, 'c', { x: 240, y: 40 }, CONTAINER)).toEqual({
      inside: true,
      order: ['a', 'c', 'b', 'd'],
      index: 1,
    });
    expect(dropSlot(SIBLINGS, 'c', { x: 20, y: 40 }, CONTAINER).order).toEqual([
      'c',
      'a',
      'b',
      'd',
    ]);
  });

  it('puts the box after a sibling when the pointer is on its right half', () => {
    expect(dropSlot(SIBLINGS, 'a', { x: 400, y: 40 }, CONTAINER)).toEqual({
      inside: true,
      order: ['b', 'a', 'c', 'd'],
      index: 1,
    });
  });

  it('puts the box on the next row when the pointer is below the first row', () => {
    expect(dropSlot(SIBLINGS, 'a', { x: 20, y: 200 }, CONTAINER).order).toEqual([
      'b',
      'c',
      'a',
      'd',
    ]);
    expect(dropSlot(SIBLINGS, 'a', { x: 600, y: 200 }, CONTAINER).order).toEqual([
      'b',
      'c',
      'd',
      'a',
    ]);
  });

  it('puts the box last when the pointer is past every sibling', () => {
    expect(dropSlot(SIBLINGS, 'a', { x: 680, y: 290 }, CONTAINER).order).toEqual([
      'b',
      'c',
      'd',
      'a',
    ]);
  });

  it('is a return outside the container: not inside, the order is unchanged', () => {
    const slot = dropSlot(SIBLINGS, 'b', { x: 900, y: 40 }, CONTAINER);
    expect(slot.inside).toBe(false);
    expect(slot.order).toEqual(['a', 'b', 'c', 'd']);
    expect(dropSlot(SIBLINGS, 'b', { x: 330, y: -20 }, CONTAINER).inside).toBe(false);
  });
});

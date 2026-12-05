export const DRAG_THRESHOLD = 6;

export interface Point {
  x: number;
  y: number;
}

export interface SiblingRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DropSlot {
  /** False when the pointer left the container: the box goes back to its place. */
  inside: boolean;
  /** The siblings in the order the drop would give. */
  order: string[];
  /** Where the dragged box sits in `order`. */
  index: number;
}

/** True once the pointer has moved `DRAG_THRESHOLD` from where it went down. */
export function dragStarted(down: Point, now: Point): boolean {
  return Math.hypot(now.x - down.x, now.y - down.y) >= DRAG_THRESHOLD;
}

/**
 * Where a box dragged among `siblings` (in their current order) lands when released at `pointer`:
 * after every sibling that comes before the pointer in reading order (the rows above, and on the
 * pointer's row the boxes whose middle is on its left).
 */
export function dropSlot(
  siblings: readonly SiblingRect[],
  dragged: string,
  pointer: Point,
  container: { x: number; y: number; w: number; h: number },
): DropSlot {
  const current = siblings.map((s) => s.id);
  const inside =
    pointer.x >= container.x &&
    pointer.x <= container.x + container.w &&
    pointer.y >= container.y &&
    pointer.y <= container.y + container.h;
  if (!inside) return { inside, order: current, index: current.indexOf(dragged) };
  const others = siblings.filter((s) => s.id !== dragged);
  const before = (s: SiblingRect): boolean =>
    pointer.y > s.y + s.h || (pointer.y >= s.y && pointer.x > s.x + s.w / 2);
  const index = others.filter(before).length;
  const order = others.map((s) => s.id);
  order.splice(index, 0, dragged);
  return { inside, order, index };
}

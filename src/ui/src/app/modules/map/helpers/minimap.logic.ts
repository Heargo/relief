import type { Camera, Viewport } from './camera.logic';
import type { MapLayout, Rect } from './layout.logic';

/** The layout bounds fitted in the minimap: `mini = world * scale + offset`. */
export interface MinimapTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface MinimapBlock extends Rect {
  id: string;
  kind: string;
}

export interface MinimapDot {
  id: string;
  x: number;
  y: number;
  color: string;
}

export interface MinimapMarks {
  /** Status of each changed node. */
  statuses: ReadonlyMap<string, string>;
  /** Nodes reached by the impact; absent while the layer is off. */
  reached?: ReadonlySet<string>;
  /** Colour of each status, plus `impact`. */
  colors: Readonly<Record<string, string>>;
}

const SYSTEM_KINDS = new Set(['repo', 'workspace', 'service', 'package']);

/** The bounds fitted in the minimap, aspect ratio kept, centred. */
export function minimapTransform(
  bounds: Rect,
  size: { width: number; height: number },
): MinimapTransform {
  if (bounds.w <= 0 || bounds.h <= 0) return { scale: 1, offsetX: 0, offsetY: 0 };
  const scale = Math.min(size.width / bounds.w, size.height / bounds.h);
  return {
    scale,
    offsetX: (size.width - bounds.w * scale) / 2 - bounds.x * scale,
    offsetY: (size.height - bounds.h * scale) / 2 - bounds.y * scale,
  };
}

/** The size of a minimap that holds the bounds exactly, within a box. */
export function minimapSize(
  bounds: Rect,
  box: { width: number; height: number },
): { width: number; height: number } {
  if (bounds.w <= 0 || bounds.h <= 0) return { width: 0, height: 0 };
  const scale = Math.min(box.width / bounds.w, box.height / bounds.h);
  return { width: Math.round(bounds.w * scale), height: Math.round(bounds.h * scale) };
}

/** Systems and modules in minimap pixels. */
export function minimapBlocks(layout: MapLayout, t: MinimapTransform): MinimapBlock[] {
  const blocks: MinimapBlock[] = [];
  for (const node of layout.nodes.values()) {
    if (!SYSTEM_KINDS.has(node.kind) && node.kind !== 'module') continue;
    blocks.push({
      id: node.id,
      kind: node.kind,
      x: node.x * t.scale + t.offsetX,
      y: node.y * t.scale + t.offsetY,
      w: node.w * t.scale,
      h: node.h * t.scale,
    });
  }
  return blocks;
}

/** The part of the world the camera shows, in minimap pixels. */
export function minimapFrame(camera: Camera, viewport: Viewport, t: MinimapTransform): Rect {
  return {
    x: (-camera.tx / camera.scale) * t.scale + t.offsetX,
    y: (-camera.ty / camera.scale) * t.scale + t.offsetY,
    w: (viewport.width / camera.scale) * t.scale,
    h: (viewport.height / camera.scale) * t.scale,
  };
}

/** The world point under a minimap point, clamped to the bounds: the new centre of the camera. */
export function minimapPointToCenter(
  point: { x: number; y: number },
  bounds: Rect,
  t: MinimapTransform,
): { x: number; y: number } {
  const x = (point.x - t.offsetX) / t.scale;
  const y = (point.y - t.offsetY) / t.scale;
  return {
    x: Math.min(bounds.x + bounds.w, Math.max(bounds.x, x)),
    y: Math.min(bounds.y + bounds.h, Math.max(bounds.y, y)),
  };
}

/** One dot at the centre of each changed node, and of each node reached by the impact. */
export function minimapDots(
  layout: MapLayout,
  marks: MinimapMarks,
  t: MinimapTransform,
): MinimapDot[] {
  const dots: MinimapDot[] = [];
  for (const node of layout.nodes.values()) {
    const status = marks.statuses.get(node.id);
    let color = status
      ? (marks.colors[status] ?? (status === 'moved' ? marks.colors['modified'] : undefined))
      : undefined;
    if (!color && marks.reached?.has(node.id)) color = marks.colors['impact'];
    if (!color) continue;
    dots.push({
      id: node.id,
      x: (node.x + node.w / 2) * t.scale + t.offsetX,
      y: (node.y + node.h / 2) * t.scale + t.offsetY,
      color,
    });
  }
  return dots;
}

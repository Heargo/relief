import type { Screen, WindowGeometry } from '../../../core/services/relief-api.service';

function overlaps(geometry: WindowGeometry & { x: number; y: number }, screen: Screen): boolean {
  return (
    geometry.x < screen.x + screen.width &&
    geometry.x + geometry.width > screen.x &&
    geometry.y < screen.y + screen.height &&
    geometry.y + geometry.height > screen.y
  );
}

/**
 * Where a detached panel window reopens: the remembered geometry while a screen still holds it;
 * else only its size, so that the window opens on the main screen. Null with nothing remembered.
 */
export function placeWindow(
  saved: WindowGeometry | null,
  screens: readonly Screen[],
): WindowGeometry | null {
  if (!saved) return null;
  const { x, y, width, height } = saved;
  if (x === undefined || y === undefined) return saved;
  return screens.some((screen) => overlaps({ x, y, width, height }, screen))
    ? saved
    : { width, height };
}

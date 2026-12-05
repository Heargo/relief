import type { PanelId, WindowGeometry } from '../../../core/services/relief-api.service';

/** What is remembered of the detached panels of a repository. */
export interface PanelMemory {
  detached: PanelId[];
  geometry: Partial<Record<PanelId, WindowGeometry>>;
}

const PANELS: readonly PanelId[] = ['journey', 'inspector'];

export const EMPTY_MEMORY: PanelMemory = { detached: [], geometry: {} };

function key(repo: string): string {
  return `relief.detachedPanels.${repo}`;
}

export function readPanelMemory(storage: Storage, repo: string): PanelMemory {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key(repo)) ?? 'null');
    if (typeof parsed !== 'object' || parsed === null) return EMPTY_MEMORY;
    const { detached, geometry } = parsed as Partial<PanelMemory>;
    return {
      detached: Array.isArray(detached) ? detached.filter((p) => PANELS.includes(p)) : [],
      geometry: typeof geometry === 'object' && geometry !== null ? geometry : {},
    };
  } catch {
    return EMPTY_MEMORY;
  }
}

export function writePanelMemory(storage: Storage, repo: string, memory: PanelMemory): void {
  try {
    storage.setItem(key(repo), JSON.stringify(memory));
  } catch {
    // The memory is a convenience: nothing to do when the storage refuses.
  }
}

import type { UiState } from '../../../core/services/relief-api.service';

/** The layers that are on, by name, for the detached panels. */
export function layerNames(layers: Readonly<Record<string, boolean>>): string[] {
  return Object.entries(layers)
    .filter(([, on]) => on)
    .map(([name]) => name);
}

/** The UI state the main window shares with the detached panels. */
export function uiState(
  selection: string | null,
  range: string | null,
  layers: Readonly<Record<string, boolean>>,
  cursor: string | null,
): UiState {
  return { selection, range, layers: layerNames(layers), cursor };
}

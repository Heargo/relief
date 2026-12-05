import { computed, inject, Injectable, signal } from '@angular/core';

import { LanguageBusiness } from '../../../core/business/language.business';
import {
  type PanelId,
  ReliefApiService,
  type UiIntent,
  type UiState,
  type WindowGeometry,
} from '../../../core/services/relief-api.service';
import { placeWindow } from '../helpers/detached-geometry.logic';
import {
  EMPTY_MEMORY,
  type PanelMemory,
  readPanelMemory,
  writePanelMemory,
} from '../helpers/panel-memory.logic';

export type { PanelId, UiIntent, UiState, WindowGeometry };

/** How long a window must stay still before its geometry is remembered. */
const GEOMETRY_DELAY_MS = 300;

const ALL_PANELS: readonly PanelId[] = ['journey', 'inspector'];

function storage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * The detached panels, seen from the main window: which ones live in their own window, their
 * geometry (remembered per repository), and the sync with them. The main window keeps the UI state
 * and publishes it (`ui-state`); the detached views send intents back (`ui-intent`).
 */
@Injectable()
export class PanelWindowsBusiness {
  private readonly api = inject(ReliefApiService);
  private readonly language = inject(LanguageBusiness);

  private readonly _detached = signal<PanelId[]>([]);
  private repo = '';
  private memory: PanelMemory = EMPTY_MEMORY;
  private latest: UiState | null = null;

  readonly detached = this._detached.asReadonly();

  isDetached(panel: PanelId): boolean {
    return this._detached().includes(panel);
  }

  /** `isDetached` as a signal, for templates that read one panel. */
  readonly journeyDetached = computed(() => this.isDetached('journey'));
  readonly inspectorDetached = computed(() => this.isDetached('inspector'));

  /**
   * Listens to the detached views (their intents are applied by `apply`) and reopens the panels
   * that were detached last time for this repository.
   */
  async start(repo: string, apply: (intent: UiIntent) => void): Promise<void> {
    this.repo = repo;
    const target = storage();
    this.memory = target ? readPanelMemory(target, repo) : EMPTY_MEMORY;
    await this.api.onUiIntent((intent) => {
      if (intent.kind === 'ready') {
        if (this.latest) void this.api.emitUiState(this.latest);
        return;
      }
      apply(intent);
    });
    // Windows left by the page before (a reload, another repository) are closed; the ones this
    // repository had detached are opened again, fresh, where they were.
    const remembered = this.memory.detached;
    const screens = remembered.length > 0 ? await this.api.screens() : [];
    for (const panel of ALL_PANELS) {
      await this.api.closePanelWindow(panel);
      if (!remembered.includes(panel)) continue;
      await this.api.openPanelWindow(
        panel,
        this.title(panel),
        placeWindow(this.memory.geometry[panel] ?? null, screens),
      );
    }
    this._detached.set([...remembered]);
    await this.api.onPanelWindowClosed((panel) => this.forget(panel));
  }

  async detach(panel: PanelId): Promise<void> {
    if (this.isDetached(panel)) return this.focus(panel);
    const screens = await this.api.screens();
    await this.api.openPanelWindow(
      panel,
      this.title(panel),
      placeWindow(this.memory.geometry[panel] ?? null, screens),
    );
    this._detached.update((list) => [...list, panel]);
    this.save({ ...this.memory, detached: [...this._detached()] });
    if (this.latest) void this.api.emitUiState(this.latest);
  }

  async attach(panel: PanelId): Promise<void> {
    await this.api.closePanelWindow(panel);
    this.forget(panel);
  }

  /** Brings the detached window to the front (a click on the rail). */
  focus(panel: PanelId): Promise<void> {
    return this.api.focusPanelWindow(panel);
  }

  /** Asks the detached views to read again what the main window holds (the "seen" state). */
  republish(): void {
    if (this.latest && this._detached().length > 0) void this.api.emitUiState(this.latest);
  }

  /** Remembers where the detached windows are, as the user moves and resizes them. */
  async trackGeometry(): Promise<void> {
    // Moving or resizing sends many events: only the last one of a burst is remembered.
    const timers = new Map<PanelId, ReturnType<typeof setTimeout>>();
    await this.api.onPanelWindowGeometry((panel, geometry) => {
      clearTimeout(timers.get(panel));
      timers.set(
        panel,
        setTimeout(() => this.rememberGeometry(panel, geometry), GEOMETRY_DELAY_MS),
      );
    });
  }

  /** Shows the UI state to the detached views, while there is one. */
  publish(state: UiState): void {
    this.latest = state;
    if (this._detached().length > 0) void this.api.emitUiState(state);
  }

  rememberGeometry(panel: PanelId, geometry: WindowGeometry): void {
    this.save({ ...this.memory, geometry: { ...this.memory.geometry, [panel]: geometry } });
  }

  private forget(panel: PanelId): void {
    this._detached.update((list) => list.filter((p) => p !== panel));
    this.save({ ...this.memory, detached: this._detached().slice() });
  }

  private save(memory: PanelMemory): void {
    this.memory = memory;
    const target = storage();
    if (target && this.repo) writePanelMemory(target, this.repo, memory);
  }

  private title(panel: PanelId): string {
    return this.language.t(`map.detach.title.${panel}`, { repo: this.repo });
  }
}

import { inject, Injectable, signal } from '@angular/core';

import {
  type PanelId,
  ReliefApiService,
  type UiState,
} from '../../../core/services/relief-api.service';

/**
 * A detached panel window: a view of the UI state the main window keeps. It never changes the
 * state itself; it sends intents, which the main window applies and answers with a new state.
 */
@Injectable()
export class DetachedViewBusiness {
  private readonly api = inject(ReliefApiService);

  private readonly _state = signal<UiState | null>(null);

  readonly state = this._state.asReadonly();

  /** Listens to the state, then asks for the current one. */
  async start(): Promise<void> {
    await this.api.onUiState((state) => this._state.set(state));
    await this.api.emitUiIntent({ kind: 'ready' });
  }

  select(node: string): Promise<void> {
    return this.api.emitUiIntent({ kind: 'select', node });
  }

  markSeen(node: string): Promise<void> {
    return this.api.emitUiIntent({ kind: 'mark-seen', node });
  }

  toggleSeen(node: string): Promise<void> {
    return this.api.emitUiIntent({ kind: 'toggle-seen', node });
  }

  next(): Promise<void> {
    return this.api.emitUiIntent({ kind: 'next' });
  }

  /** Puts the panel back in the main window: its window closes and the main window hears of it. */
  attach(panel: PanelId): Promise<void> {
    return this.api.closePanelWindow(panel);
  }
}

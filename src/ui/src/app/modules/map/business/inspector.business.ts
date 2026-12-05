import { computed, Injectable, signal } from '@angular/core';

export type InspectorTab = 'diff' | 'impact' | 'dependencies' | 'details';

/** A tile of the overview: the group of the list it filters on. */
export type OverviewTile = 'signatures' | 'violations' | 'couplings' | 'out-of-diff';

/**
 * State of the right panel: the tab of the node inspector (one per mode, kept from one node to
 * the next) and the tile that filters the overview.
 */
@Injectable()
export class InspectorBusiness {
  private readonly _review = signal(false);
  private readonly _reviewTab = signal<InspectorTab>('diff');
  private readonly _exploreTab = signal<InspectorTab>('details');
  private readonly _selected = signal<string | null>(null);
  private readonly _tileFilter = signal<OverviewTile | null>(null);

  /** The tab of the current mode. */
  readonly tab = computed(() => (this._review() ? this._reviewTab() : this._exploreTab()));
  readonly selected = this._selected.asReadonly();
  readonly tileFilter = this._tileFilter.asReadonly();

  setReviewMode(review: boolean): void {
    this._review.set(review);
  }

  setTab(tab: InspectorTab): void {
    (this._review() ? this._reviewTab : this._exploreTab).set(tab);
  }

  /** The selection moves: the tab stays. */
  selectNode(id: string | null): void {
    this._selected.set(id);
  }

  /** A click on a tile filters on its group, a second click removes the filter. */
  toggleTile(tile: OverviewTile): void {
    this._tileFilter.update((current) => (current === tile ? null : tile));
  }
}

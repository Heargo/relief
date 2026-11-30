import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnInit,
  untracked,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';

import { LanguageBusiness } from '../../../../core/business/language.business';
import { ThemeBusiness } from '../../../../core/business/theme.business';
import type { PanelId } from '../../../../core/services/relief-api.service';
import { ReadingOrderBusiness } from '../../../review/business/reading-order.business';
import { ReadingOrderSectionComponent } from '../../../review/components/reading-order-section/reading-order-section.component';
import { DetachedViewBusiness } from '../../business/detached-view.business';
import { RepoBusiness } from '../../business/repo.business';
import { InspectorBusiness, type InspectorTab } from '../../business/inspector.business';
import { NodePanelComponent } from '../node-panel/node-panel.component';

/**
 * The content of a detached panel window: only the panel. It shows the UI state the main window
 * sends and asks the main window, by intents, for any change.
 */
@Component({
  selector: 'app-panel-window',
  imports: [TranslatePipe, NodePanelComponent, ReadingOrderSectionComponent],
  providers: [RepoBusiness, DetachedViewBusiness, ReadingOrderBusiness, InspectorBusiness],
  templateUrl: './panel-window.component.html',
  styleUrl: './panel-window.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelWindowComponent implements OnInit {
  /** The panel of the route (`journey` or `inspector`). */
  readonly panel = input.required<string>();

  protected readonly repo = inject(RepoBusiness);
  protected readonly view = inject(DetachedViewBusiness);
  protected readonly reading = inject(ReadingOrderBusiness);
  protected readonly inspector = inject(InspectorBusiness);
  /** The window has no diff nor impact: only what the graph alone tells. */
  protected readonly tabs: readonly InspectorTab[] = ['dependencies', 'details'];
  // Applies the theme of the user, like the main window.
  private readonly theme = inject(ThemeBusiness);
  private readonly language = inject(LanguageBusiness);
  private readonly title = inject(Title);

  protected readonly isJourney = computed(() => this.panel() === 'journey');
  protected readonly panelId = computed<PanelId>(() =>
    this.isJourney() ? 'journey' : 'inspector',
  );

  /** The ids of the entries that are seen, for the list. */
  protected readonly seenIds = computed(() => {
    const ids = this.reading.ids().flatMap((id) => [id, ...(this.reading.groupOf(id) ?? [])]);
    return new Set(ids.filter((id) => this.reading.isSeen(id)));
  });

  constructor() {
    // The window title names the panel and the repository (the native title is overwritten by
    // the page title once the page loads).
    effect(() => {
      const repo = this.repo.repoName();
      this.language.current();
      if (repo)
        this.title.setTitle(this.language.t(`map.detach.title.${this.panelId()}`, { repo }));
    });
    // The selected node may not be in the graph the view loaded: load what holds it.
    effect(() => {
      const id = this.view.state()?.selection;
      const snapshot = this.repo.snapshot();
      if (!id || !snapshot || snapshot.graph.nodes.some((n) => n.id === id)) return;
      untracked(() => void this.repo.reveal(id));
    });
    // The journey reads the order and what is seen again at each state: "seen" lives in the core.
    effect(() => {
      const state = this.view.state();
      if (!state || !this.isJourney() || this.repo.status() !== 'ready') return;
      const range = state.range ?? this.repo.range();
      untracked(() => void this.reading.load(range));
    });
  }

  ngOnInit(): void {
    void this.repo.load();
    void this.view.start();
  }

  protected onMove(move: 'next' | 'previous'): void {
    if (move === 'next') void this.view.next();
  }

  protected markSelected(): void {
    const selection = this.view.state()?.selection;
    if (!selection) return;
    void this.view.markSeen(selection).then(() => this.view.next());
  }
}

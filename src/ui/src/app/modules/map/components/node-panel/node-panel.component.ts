import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';

import { TrustHtmlPipe } from '../../../../core/pipes/trust-html.pipe';
import type { GraphSnapshot, Metrics } from '../../../../core/models/contract';
import { clickedReference } from '../../../review/helpers/code-references.logic';
import type { InspectorTab } from '../../business/inspector.business';
import { NodePanelBusiness } from '../../business/node-panel.business';
import type { NodePanelFacts } from '../../helpers/node-panel.logic';
import type { ImpactStats, NodeChangeSummary } from '../../helpers/inspector.logic';

const ALL_TABS: readonly InspectorTab[] = ['diff', 'impact', 'dependencies', 'details'];

/** Right panel of a selected node: facts of the graph, fine links and code. */
@Component({
  selector: 'app-node-panel',
  imports: [TranslatePipe, NgTemplateOutlet, TrustHtmlPipe],
  providers: [NodePanelBusiness],
  templateUrl: './node-panel.component.html',
  styleUrl: './node-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NodePanelComponent {
  protected readonly panel = inject(NodePanelBusiness);

  readonly graph = input.required<GraphSnapshot>();
  readonly nodeId = input.required<string>();
  /** Metrics of the node over the churn window; none while they are not loaded. */
  readonly metrics = input<Metrics | null>(null);
  /** A line of the code to mark and scroll to. */
  readonly focusLine = input<number | null>(null);
  /** The tab shown; none (the default) shows every section, without tab bar. */
  readonly tab = input<InspectorTab | null>(null);
  /** The tabs of the bar. */
  readonly tabs = input<readonly InspectorTab[]>(ALL_TABS);
  /** The counts of the Diff and Impact tabs, which the parent fills in. */
  readonly diffCount = input(0);
  readonly impactCount = input(0);
  /** The three figures of the impact; none until it is loaded. */
  readonly stats = input<ImpactStats | null>(null);
  /** What the diff changes in the node; none outside a diff. */
  readonly change = input<NodeChangeSummary | null>(null);
  /** The actions of the header (mark seen, next, center). */
  readonly actions = input(false);
  readonly canMarkSeen = input(true);
  readonly canNextSeen = input(true);
  readonly tabChange = output<InspectorTab>();
  readonly markSeen = output<void>();
  readonly nextSeen = output<void>();
  readonly center = output<void>();
  readonly selectNode = output<string>();

  protected readonly showDependencies = computed(
    () => this.tab() === null || this.tab() === 'dependencies',
  );
  protected readonly showDetails = computed(() => this.tab() === null || this.tab() === 'details');

  protected statRows(stats: ImpactStats): { key: keyof ImpactStats; value: number }[] {
    return [
      { key: 'direct', value: stats.direct },
      { key: 'transitive', value: stats.transitive },
      { key: 'untested', value: stats.untested },
    ];
  }

  /** The tone of the status chip: the status of the node in the diff. */
  protected chipTone(status: string): string {
    switch (status) {
      case 'added':
        return 'add';
      case 'removed':
        return 'del';
      case 'moved':
        return 'mov';
      case 'unchanged':
        return '';
      default:
        return 'mod';
    }
  }

  protected countOf(tab: InspectorTab, facts: NodePanelFacts): number {
    switch (tab) {
      case 'diff':
        return this.diffCount();
      case 'impact':
        return this.impactCount();
      case 'dependencies':
        return facts.uses.length + facts.usedBy.length;
      case 'details':
        return facts.children.length;
    }
  }
  /** A linked identifier of the code was clicked: `keepReading` is a `Ctrl` + click. */
  readonly codeReference = output<{ target: string; keepReading: boolean }>();

  protected clickCode(event: MouseEvent): void {
    const clicked = clickedReference(event);
    if (clicked) this.codeReference.emit(clicked);
  }

  private readonly host = inject(ElementRef<HTMLElement>);

  constructor() {
    effect(() => {
      void this.panel.show(this.graph(), this.nodeId());
    });
    afterRenderEffect(() => {
      const line = this.focusLine();
      this.panel.lines();
      if (line === null) return;
      const marked = (this.host.nativeElement as HTMLElement).querySelector(
        '[data-focused="true"]',
      );
      marked?.scrollIntoView?.({ block: 'center' });
    });
  }
}

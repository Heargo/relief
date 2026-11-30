import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { LanguageBusiness } from '../../../../core/business/language.business';
import type { ReviewSummary } from '../../../../core/models/contract';
import {
  displayPath,
  nodeLabel,
  rankSignals,
  signalCount,
  splitSignals,
} from '../../helpers/review-summary.logic';

/** The "Signals" section of the left bar: what a reviewer should look at first. */
@Component({
  selector: 'app-signals-section',
  imports: [TranslatePipe, NgTemplateOutlet],
  templateUrl: './signals-section.component.html',
  styleUrl: './signals-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignalsSectionComponent {
  private readonly language = inject(LanguageBusiness);

  readonly summary = input.required<ReviewSummary>();
  readonly nodeSelect = output<string>();

  protected readonly label = nodeLabel;
  protected readonly path = displayPath;
  protected readonly count = computed(() => signalCount(this.summary()));
  protected readonly expanded = signal(false);
  private readonly ranking = computed(() => rankSignals(this.summary()));
  protected readonly split = computed(() => splitSignals(this.ranking().ranked));
  protected readonly shown = computed(() => this.split().shown);
  protected readonly quiet = computed(() => this.ranking().quiet);

  protected violationRule(node: string): string {
    return this.summary().violations.find((v) => v.introduced && v.edge.from === node)?.rule ?? '';
  }

  protected callers(node: string): string {
    const sig = this.summary().signatures.find((s) => s.breaking && s.node === node);
    if (!sig) return '';
    return `${this.plural('review.signals.callers', sig.transitiveCallers)} · ${this.plural('review.signals.withoutTests', sig.untestedCallers)}`;
  }

  protected plural(key: string, count: number): string {
    return this.language.t(count === 1 ? `${key}_one` : key, { count });
  }
}

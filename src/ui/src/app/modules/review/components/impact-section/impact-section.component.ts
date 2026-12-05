import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Checkbox } from '@openng/optimus-ui/checkbox';

import { LanguageBusiness } from '../../../../core/business/language.business';
import type { ImpactResponse } from '../../../../core/models/contract';
import {
  foldedBeyond,
  groupByDepth,
  IMPACT_DEPTHS,
  type ImpactDepth,
  type ImpactDirection,
  serviceCount,
  withinDepth,
  withoutTests,
} from '../../helpers/impact.logic';
import { verifiedCallers } from '../../helpers/orientation.logic';
import { nodeLabel } from '../../helpers/review-summary.logic';

/** The "impact radius" section of the right panel: who a symbol reaches, by depth. */
@Component({
  selector: 'app-impact-section',
  imports: [TranslatePipe, FormsModule, Checkbox],
  templateUrl: './impact-section.component.html',
  styleUrl: './impact-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImpactSectionComponent {
  private readonly language = inject(LanguageBusiness);

  readonly impact = input.required<ImpactResponse>();
  readonly direction = input<ImpactDirection>('callers');
  readonly followHttp = input(true);
  /** Ids marked seen or verified. */
  readonly verified = input<readonly string[]>([]);
  readonly depth = input<ImpactDepth>('all');
  readonly depthChange = output<ImpactDepth>();
  readonly directionChange = output<ImpactDirection>();
  readonly followHttpChange = output<boolean>();
  readonly nodeSelect = output<string>();

  protected readonly directions: ImpactDirection[] = ['callers', 'dependencies'];
  protected readonly label = nodeLabel;
  protected readonly depths = IMPACT_DEPTHS;
  protected readonly shown = computed(() => withinDepth(this.impact().reached, this.depth()));
  protected readonly groups = computed(() => groupByDepth(this.shown()));
  protected readonly folded = computed(() => foldedBeyond(this.impact().reached, this.depth()));
  protected readonly total = computed(() => this.impact().reached.length);
  protected readonly untested = computed(() => withoutTests(this.impact().reached));
  protected readonly callers = computed(() =>
    verifiedCallers(this.impact().reached, this.verified()),
  );
  protected readonly services = computed(() => serviceCount(this.impact().reached));

  protected isVerified(id: string): boolean {
    return this.verified().includes(id);
  }

  protected plural(key: string, count: number): string {
    return this.language.t(count === 1 ? `${key}_one` : key, { count });
  }

  protected depthLabel(depth: number): string {
    return depth === 1
      ? this.language.t('review.impact.direct')
      : this.language.t('review.impact.hops', { count: depth });
  }
}

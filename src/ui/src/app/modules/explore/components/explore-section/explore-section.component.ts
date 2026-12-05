import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { LanguageBusiness } from '../../../../core/business/language.business';
import type { EntryGroup, Overview } from '../../helpers/explore.logic';

/** The left-bar sections of the exploration mode: the entry points and the overview figures. */
@Component({
  selector: 'app-explore-section',
  imports: [TranslatePipe],
  templateUrl: './explore-section.component.html',
  styleUrl: './explore-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExploreSectionComponent {
  private readonly language = inject(LanguageBusiness);

  readonly groups = input.required<EntryGroup[]>();
  readonly overview = input.required<Overview | null>();
  readonly label = input.required<(id: string) => string>();
  readonly nodeSelect = output<string>();

  /** What the figures line does not say, in its tooltip: detector, externals and kinds of links. */
  protected details(overview: Overview): string {
    const links = Object.entries(overview.links).map(
      ([kind, count]) => `${this.language.t(`explore.overview.linkKinds.${kind}`)} : ${count}`,
    );
    return [
      `${this.language.t('explore.overview.detector')} : ${overview.detector}`,
      this.language.t('explore.overview.externals', { count: overview.externals }),
      ...links,
    ].join('\n');
  }
}

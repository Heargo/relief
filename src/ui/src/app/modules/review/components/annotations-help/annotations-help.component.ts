import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { LanguageBusiness } from '../../../../core/business/language.business';

const FIELDS = ['source', 'summary', 'at', 'lines', 'kind', 'text'] as const;

/** The help "Launch relief from an agent…": CLI examples and the format of the annotations file. */
@Component({
  selector: 'app-annotations-help',
  imports: [TranslatePipe],
  templateUrl: './annotations-help.component.html',
  styleUrl: './annotations-help.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnnotationsHelpComponent {
  private readonly language = inject(LanguageBusiness);

  protected readonly fields = FIELDS;

  /** The three launch examples: a file, the standard input, several repositories. */
  protected readonly examples = computed(() => {
    this.language.current();
    const t = (key: string) => this.language.t(`review.annotations.help.${key}`);
    return {
      file: 'relief ~/dev/shop -s feat/promo-codes -i main \\\n  --annotations review-142.json --by claude-code',
      stdin: `relief ~/dev/shop -s feat/promo-codes -i main --by claude-code --annotations - <<'EOF'
{
  "summary": ${JSON.stringify(t('exampleSummary'))},
  "annotations": [
    { "at": "apps/api/auth/session.ts#SessionStore.refresh", "kind": "warning",
      "text": ${JSON.stringify(t('exampleRefresh'))} },
    { "at": "apps/web/components/PromoCodeInput.tsx", "lines": [1, 1], "kind": "question",
      "text": ${JSON.stringify(t('exampleQuestion'))} },
    { "kind": "warning", "text": ${JSON.stringify(t('exampleWarning'))} }
  ]
}
EOF`,
      multi: `relief ~/dev/platform \\
  --repo acme-web=feat/promo-codes:main --repo acme-api=feature/ORD-142:develop \\
  --annotations ord-142.json --by "ci · danger-bot"`,
      comment: t('exampleComment'),
    };
  });
}

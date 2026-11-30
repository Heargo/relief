import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { LanguageBusiness } from '../../../../core/business/language.business';

export type InspectorKind = 'none' | 'node' | 'edge' | 'bundle';

/**
 * Head of the right panel (mockup `rhead`): what is inspected as a crumb, the way back to the
 * overview when something is selected, and the detach button.
 */
@Component({
  selector: 'app-inspector-header',
  imports: [TranslatePipe],
  templateUrl: './inspector-header.component.html',
  styleUrl: './inspector-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InspectorHeaderComponent {
  private readonly language = inject(LanguageBusiness);

  readonly kind = input.required<InspectorKind>();
  /** The kind of the selected node, in words. */
  readonly subtitle = input<string>('');
  /** Where it is: the path of its file, or the two ends of an edge. */
  readonly crumb = input<string>('');
  /** What the head says with nothing selected: the overview. */
  readonly title = input<string>('');
  readonly close = output<void>();
  readonly detach = output<void>();

  /** The pill of the crumb: the kind of the node, or "Edge". */
  protected readonly pill = computed(() => {
    if (this.kind() === 'node') return this.subtitle() || this.language.t('map.inspector.node');
    return this.language.t(`map.inspector.${this.kind()}`);
  });
}

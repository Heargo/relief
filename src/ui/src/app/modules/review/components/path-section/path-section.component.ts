import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { nodeLabel } from '../../helpers/review-summary.logic';

/** The "path" section of the right panel: the steps from the selection to another node. */
@Component({
  selector: 'app-path-section',
  imports: [TranslatePipe],
  templateUrl: './path-section.component.html',
  styleUrl: './path-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PathSectionComponent {
  /** The steps, ends included; null when the nodes are not connected. */
  readonly steps = input.required<readonly string[] | null>();
  readonly target = input.required<string>();
  readonly nodeSelect = output<string>();
  readonly close = output<void>();

  protected readonly label = nodeLabel;
}

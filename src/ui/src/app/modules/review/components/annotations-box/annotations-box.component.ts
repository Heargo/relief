import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import type { Annotation } from '../../../../core/models/contract';
import { ANNOTATION_GLYPHS, annotationDetail } from '../../helpers/annotations.logic';

/** The "Annotations" block of the inspector: those of the selected node and of its content. */
@Component({
  selector: 'app-annotations-box',
  imports: [TranslatePipe],
  templateUrl: './annotations-box.component.html',
  styleUrl: './annotations-box.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnnotationsBoxComponent {
  /** The selected node. */
  readonly nodeId = input.required<string>();
  /** The annotations of the node and of its content, in the order of the file. */
  readonly annotations = input.required<readonly Annotation[]>();
  /** Tooltip of the source chip, the same as in the left bar. */
  readonly sourceTitle = input('');
  readonly doneChange = output<{ index: number; done: boolean }>();

  protected readonly glyphs = ANNOTATION_GLYPHS;
  protected readonly source = computed(() => this.annotations()[0]?.source ?? '');
  protected readonly items = computed(() =>
    this.annotations().map((annotation) => ({
      annotation,
      detail: annotationDetail(annotation, this.nodeId()),
    })),
  );
}

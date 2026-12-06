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
import type { Annotation, LaunchBrief } from '../../../../core/models/contract';
import {
  ANNOTATION_GLYPHS,
  annotationTarget,
  foldAnnotations,
  sourceTooltip,
} from '../../helpers/annotations.logic';

/** The "Annotations" section of the left bar: what the launch provided, never computed by relief. */
@Component({
  selector: 'app-annotations-section',
  imports: [TranslatePipe],
  templateUrl: './annotations-section.component.html',
  styleUrl: './annotations-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnnotationsSectionComponent {
  private readonly language = inject(LanguageBusiness);

  readonly brief = input.required<LaunchBrief>();
  /** The selected node: the rows aimed at it are highlighted. */
  readonly selected = input<string | null>(null);
  readonly annotationSelect = output<Annotation>();
  readonly doneChange = output<{ index: number; done: boolean }>();
  readonly helpOpen = output<void>();

  protected readonly glyphs = ANNOTATION_GLYPHS;
  protected readonly contextOpen = signal(false);
  protected readonly expanded = signal(false);

  protected readonly doneCount = computed(
    () => this.brief().annotations.filter((a) => a.done).length,
  );
  protected readonly fold = computed(() =>
    foldAnnotations(this.brief().annotations, this.expanded()),
  );
  protected readonly rows = computed(() =>
    this.fold().shown.map((annotation) => ({
      annotation,
      target: annotationTarget(annotation),
    })),
  );

  protected readonly tooltip = computed(() =>
    sourceTooltip(this.brief(), this.language.current(), (k, p) => this.language.t(k, p)),
  );

  protected isSelected(annotation: Annotation): boolean {
    const { target } = annotation;
    const selected = this.selected();
    return selected !== null && target.type === 'node' && target.id === selected;
  }

  protected toggleDone(event: Event, annotation: Annotation): void {
    event.stopPropagation();
    this.doneChange.emit({ index: annotation.index, done: !annotation.done });
  }

  protected openHelp(event: Event): void {
    event.preventDefault();
    this.helpOpen.emit();
  }
}

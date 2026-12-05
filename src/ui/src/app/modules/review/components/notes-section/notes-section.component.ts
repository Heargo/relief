import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import type { NoteKind, NoteStatus, ReviewNote } from '../../../../core/models/contract';
import { type DisplayedNote, type NoteFilter } from '../../helpers/review-notes.logic';
import { nodeLabel } from '../../helpers/review-summary.logic';

/** The "Notes" section of the left bar: the review notes of the range, filtered. */
@Component({
  selector: 'app-notes-section',
  imports: [TranslatePipe],
  templateUrl: './notes-section.component.html',
  styleUrl: './notes-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotesSectionComponent {
  readonly notes = input.required<DisplayedNote[]>();
  readonly total = input.required<number>();
  readonly filter = input.required<NoteFilter>();
  readonly filterChange = output<NoteFilter>();
  readonly nodeSelect = output<string>();
  readonly toggle = output<ReviewNote>();
  readonly remove = output<ReviewNote>();

  protected readonly kinds: (NoteKind | 'all')[] = ['all', 'note', 'question', 'to_fix'];
  protected readonly statuses: (NoteStatus | 'all')[] = ['all', 'open', 'resolved'];
  protected readonly label = nodeLabel;
}

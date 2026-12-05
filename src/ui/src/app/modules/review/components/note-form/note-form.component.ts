import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { InputText } from '@openng/optimus-ui/inputtext';

import type { NoteKind } from '../../../../core/models/contract';

/** The form of a note in the inspector: a kind and a text. */
@Component({
  selector: 'app-note-form',
  imports: [TranslatePipe, InputText],
  templateUrl: './note-form.component.html',
  styleUrl: './note-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoteFormComponent {
  readonly save = output<{ kind: NoteKind; text: string }>();
  readonly cancel = output<void>();

  protected readonly kinds: NoteKind[] = ['note', 'question', 'to_fix'];
  protected readonly kind = signal<NoteKind>('note');
  protected readonly text = signal('');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterNextRender(() => this.host.nativeElement.querySelector('input')?.focus());
  }

  protected submit(): void {
    if (this.text().trim() !== '') this.save.emit({ kind: this.kind(), text: this.text() });
  }
}

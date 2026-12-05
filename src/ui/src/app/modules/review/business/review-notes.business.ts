import { computed, inject, Injectable, signal } from '@angular/core';

import type { NoteKind, ReviewNote } from '../../../core/models/contract';
import { ReliefApiService } from '../../../core/services/relief-api.service';
import { filterNotes, type NoteFilter } from '../helpers/review-notes.logic';

/** Where a note being written is anchored. */
export interface NoteAnchor {
  node: string;
  to: string | null;
  line: number | null;
}

/** The review notes of a range (kept by the core, next to the seen state) and the form. */
@Injectable()
export class ReviewNotesBusiness {
  private readonly api = inject(ReliefApiService);

  private readonly _notes = signal<ReviewNote[]>([]);
  private readonly _filter = signal<NoteFilter>({ kind: 'all', status: 'all' });
  private readonly _error = signal<string | null>(null);
  private readonly _form = signal<NoteAnchor | null>(null);
  private readonly _copied = signal(false);
  private copiedTimer: ReturnType<typeof setTimeout> | null = null;
  private range = 'HEAD';
  private token = 0;

  readonly notes = this._notes.asReadonly();
  /** Why the last change of a note failed; null once something worked. */
  readonly error = this._error.asReadonly();
  readonly filter = this._filter.asReadonly();
  /** The anchor of the note being written; null while the form is closed. */
  readonly form = this._form.asReadonly();
  /** The review was just copied (shown for a moment). */
  readonly copied = this._copied.asReadonly();
  readonly shown = computed(() => filterNotes(this._notes(), this._filter()));

  async load(range: string | null): Promise<void> {
    const token = ++this.token;
    this.range = range ?? 'HEAD';
    try {
      const notes = await this.api.reviewNotes(this.range);
      if (token === this.token) this._notes.set(notes);
    } catch {
      if (token === this.token) this._notes.set([]);
    }
  }

  /** Copies the Markdown of the review (open notes only) to the clipboard. */
  async copyReview(): Promise<void> {
    await this.attempt(async () => {
      await this.api.copyText(await this.api.reviewMarkdown(this.range, false));
      this._copied.set(true);
      if (this.copiedTimer !== null) clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(() => this._copied.set(false), 2000);
    });
  }

  setFilter(filter: NoteFilter): void {
    this._filter.set(filter);
  }

  openForm(node: string, to: string | null = null, line: number | null = null): void {
    this._form.set({ node, to, line });
  }

  closeForm(): void {
    this._form.set(null);
  }

  async add(kind: NoteKind, text: string): Promise<void> {
    const anchor = this._form();
    const trimmed = text.trim();
    if (!anchor || trimmed === '') return;
    await this.attempt(async () => {
      const note = await this.api.addReviewNote(this.range, { ...anchor, kind, text: trimmed });
      this._notes.update((notes) => [...notes, note]);
      this._form.set(null);
    });
  }

  async toggleResolved(note: ReviewNote): Promise<void> {
    const updated: ReviewNote = {
      ...note,
      status: note.status === 'open' ? 'resolved' : 'open',
    };
    await this.attempt(async () => {
      await this.api.updateReviewNote(this.range, updated);
      this._notes.update((notes) => notes.map((n) => (n.id === note.id ? updated : n)));
    });
  }

  async remove(note: ReviewNote): Promise<void> {
    await this.attempt(async () => {
      await this.api.deleteReviewNote(this.range, note.id);
      this._notes.update((notes) => notes.filter((n) => n.id !== note.id));
    });
  }

  private async attempt(change: () => Promise<void>): Promise<void> {
    this._error.set(null);
    try {
      await change();
    } catch (error) {
      this._error.set(error instanceof Error ? error.message : String(error));
    }
  }
}

import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReviewNote } from '../../../core/models/contract';
import { ReliefApiService } from '../../../core/services/relief-api.service';
import { ReviewNotesBusiness } from './review-notes.business';

const NODE = 'pkg:a::file:a.ts::sym:f';
const note = (over: Partial<ReviewNote> = {}): ReviewNote => ({
  id: 1,
  node: NODE,
  to: null,
  line: null,
  kind: 'question',
  status: 'open',
  text: 'why',
  ...over,
});

const api = {
  reviewNotes: vi.fn(),
  addReviewNote: vi.fn(),
  updateReviewNote: vi.fn(),
  deleteReviewNote: vi.fn(),
};

function business(): ReviewNotesBusiness {
  TestBed.configureTestingModule({
    providers: [ReviewNotesBusiness, { provide: ReliefApiService, useValue: api }],
  });
  return TestBed.inject(ReviewNotesBusiness);
}

describe('ReviewNotesBusiness', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    api.reviewNotes.mockResolvedValue([]);
  });

  it('loads the notes of a range', async () => {
    api.reviewNotes.mockResolvedValue([note()]);
    const b = business();
    await b.load('a...b');
    expect(api.reviewNotes).toHaveBeenCalledWith('a...b');
    expect(b.notes()).toEqual([note()]);
  });

  it('adds a note on the anchor of the form, with its line, then closes the form', async () => {
    api.addReviewNote.mockResolvedValue(note({ line: 7 }));
    const b = business();
    await b.load('a...b');
    b.openForm(NODE, null, 7);
    await b.add('question', '  why  ');
    expect(api.addReviewNote).toHaveBeenCalledWith('a...b', {
      node: NODE,
      to: null,
      line: 7,
      kind: 'question',
      text: 'why',
    });
    expect(b.notes()).toHaveLength(1);
    expect(b.form()).toBeNull();
  });

  it('does not add an empty note', async () => {
    const b = business();
    b.openForm(NODE);
    await b.add('note', '   ');
    expect(api.addReviewNote).not.toHaveBeenCalled();
  });

  it('settles and reopens a note, then deletes it', async () => {
    api.reviewNotes.mockResolvedValue([note()]);
    const b = business();
    await b.load(null);
    await b.toggleResolved(b.notes()[0]);
    expect(b.notes()[0].status).toBe('resolved');
    await b.toggleResolved(b.notes()[0]);
    expect(b.notes()[0].status).toBe('open');
    await b.remove(b.notes()[0]);
    expect(b.notes()).toEqual([]);
  });

  it('keeps the form and reports the message when the API rejects', async () => {
    api.addReviewNote.mockRejectedValue(new Error('no data folder'));
    const b = business();
    b.openForm(NODE);
    await b.add('note', 'x');
    expect(b.error()).toBe('no data folder');
    expect(b.form()).not.toBeNull();
    expect(b.notes()).toEqual([]);
  });

  it('keeps the list and reports the message when update or delete rejects', async () => {
    api.reviewNotes.mockResolvedValue([note()]);
    api.updateReviewNote.mockRejectedValue(new Error('boom'));
    api.deleteReviewNote.mockRejectedValue(new Error('bang'));
    const b = business();
    await b.load(null);
    await b.toggleResolved(b.notes()[0]);
    expect(b.error()).toBe('boom');
    expect(b.notes()[0].status).toBe('open');
    await b.remove(b.notes()[0]);
    expect(b.error()).toBe('bang');
    expect(b.notes()).toHaveLength(1);
  });
});

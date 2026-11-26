import { describe, expect, it } from 'vitest';

import type { ReviewNote } from '../../../core/models/contract';
import { filterNotes, noteBadges, withVanished } from './review-notes.logic';

// API expected (review-notes.logic.ts):
//  - noteBadges(notes, parentOf): Map<nodeId, { open: number; kind: NoteKind }> where `open` counts
//    the open notes anchored on the node or on any of its descendants, `kind` is the most serious
//    among them (to_fix > question > note); resolved notes and nodes without open note are absent;
//    `parentOf(id)` gives the parent id or null;
//  - filterNotes(notes, { kind: NoteKind | 'all', status: NoteStatus | 'all' });
//  - withVanished(notes, existingIds: ReadonlySet<string>): the notes in the same order, each with
//    `vanished: true` when its node (or, for an edge note, one of its two ends) is not in the set.
const PKG = 'pkg:@acme/api/auth';
const FILE = `${PKG}::file:apps/api/auth/session.ts`;
const REFRESH = `${FILE}::sym:SessionStore.refresh`;
const LOGIN = `${FILE}::sym:SessionStore.login`;
const OTHER = 'pkg:@acme/web';

const PARENTS: Record<string, string | null> = {
  [PKG]: null,
  [FILE]: PKG,
  [REFRESH]: FILE,
  [LOGIN]: FILE,
  [OTHER]: null,
};
const parentOf = (id: string) => PARENTS[id] ?? null;

let next = 1;
function note(over: Partial<ReviewNote>): ReviewNote {
  return {
    id: next++,
    node: REFRESH,
    to: null,
    line: null,
    kind: 'note',
    status: 'open',
    text: 't',
    ...over,
  };
}

describe('noteBadges', () => {
  it('counts the open notes of a node and takes the colour of the most serious kind', () => {
    const badges = noteBadges(
      [note({ kind: 'note' }), note({ kind: 'to_fix' }), note({ kind: 'question' })],
      parentOf,
    );
    expect(badges.get(REFRESH)).toEqual({ open: 3, kind: 'to_fix' });
  });

  it('a question outranks a note', () => {
    const badges = noteBadges([note({ kind: 'note' }), note({ kind: 'question' })], parentOf);
    expect(badges.get(REFRESH)).toEqual({ open: 2, kind: 'question' });
  });

  it('rolls up into every ancestor box', () => {
    const badges = noteBadges(
      [note({ node: REFRESH, kind: 'question' }), note({ node: LOGIN, kind: 'note' })],
      parentOf,
    );
    expect(badges.get(REFRESH)).toEqual({ open: 1, kind: 'question' });
    expect(badges.get(LOGIN)).toEqual({ open: 1, kind: 'note' });
    expect(badges.get(FILE)).toEqual({ open: 2, kind: 'question' });
    expect(badges.get(PKG)).toEqual({ open: 2, kind: 'question' });
    expect(badges.has(OTHER)).toBe(false);
  });

  it('ignores resolved notes', () => {
    const badges = noteBadges(
      [note({ status: 'resolved', kind: 'to_fix' }), note({ kind: 'note' })],
      parentOf,
    );
    expect(badges.get(REFRESH)).toEqual({ open: 1, kind: 'note' });
    expect(badges.get(PKG)).toEqual({ open: 1, kind: 'note' });
  });

  it('has no badge when every note is resolved', () => {
    const badges = noteBadges([note({ status: 'resolved' })], parentOf);
    expect(badges.size).toBe(0);
  });

  it('a note on a diff line still counts on its node', () => {
    const badges = noteBadges([note({ line: 15, kind: 'question' })], parentOf);
    expect(badges.get(REFRESH)).toEqual({ open: 1, kind: 'question' });
  });
});

describe('filterNotes', () => {
  const all = [
    note({ id: 1, kind: 'note', status: 'open' }),
    note({ id: 2, kind: 'question', status: 'open' }),
    note({ id: 3, kind: 'question', status: 'resolved' }),
    note({ id: 4, kind: 'to_fix', status: 'resolved' }),
  ];
  const ids = (notes: ReviewNote[]) => notes.map((n) => n.id);

  it('"all" and "all" keep everything, in order', () => {
    expect(ids(filterNotes(all, { kind: 'all', status: 'all' }))).toEqual([1, 2, 3, 4]);
  });

  it('filters by kind', () => {
    expect(ids(filterNotes(all, { kind: 'question', status: 'all' }))).toEqual([2, 3]);
  });

  it('filters by status', () => {
    expect(ids(filterNotes(all, { kind: 'all', status: 'resolved' }))).toEqual([3, 4]);
  });

  it('combines kind and status', () => {
    expect(ids(filterNotes(all, { kind: 'question', status: 'open' }))).toEqual([2]);
    expect(ids(filterNotes(all, { kind: 'note', status: 'resolved' }))).toEqual([]);
  });
});

describe('withVanished', () => {
  it('marks the notes whose node is gone and keeps them listed', () => {
    const notes = [note({ id: 1, node: REFRESH }), note({ id: 2, node: LOGIN })];
    const out = withVanished(notes, new Set([REFRESH]));
    expect(out.map((n) => [n.id, n.vanished])).toEqual([
      [1, false],
      [2, true],
    ]);
  });

  it('an edge note vanishes when either end is gone', () => {
    const edge = note({ id: 5, node: REFRESH, to: LOGIN });
    expect(withVanished([edge], new Set([REFRESH, LOGIN]))[0].vanished).toBe(false);
    expect(withVanished([edge], new Set([REFRESH]))[0].vanished).toBe(true);
    expect(withVanished([edge], new Set([LOGIN]))[0].vanished).toBe(true);
  });
});

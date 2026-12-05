import type { NoteKind, NoteStatus, ReviewNote } from '../../../core/models/contract';

export interface NoteBadge {
  open: number;
  kind: NoteKind;
}

export interface NoteFilter {
  kind: NoteKind | 'all';
  status: NoteStatus | 'all';
}

export type DisplayedNote = ReviewNote & { vanished: boolean };

const SEVERITY: Record<NoteKind, number> = { note: 0, question: 1, to_fix: 2 };

/** Open notes per node, rolled up into every ancestor; the kind is the most serious one. */
export function noteBadges(
  notes: readonly ReviewNote[],
  parentOf: (id: string) => string | null,
): Map<string, NoteBadge> {
  const badges = new Map<string, NoteBadge>();
  for (const note of notes) {
    if (note.status !== 'open') continue;
    const seen = new Set<string>();
    for (let id: string | null = note.node; id !== null && !seen.has(id); id = parentOf(id)) {
      seen.add(id);
      const badge = badges.get(id);
      if (!badge) badges.set(id, { open: 1, kind: note.kind });
      else {
        badge.open += 1;
        if (SEVERITY[note.kind] > SEVERITY[badge.kind]) badge.kind = note.kind;
      }
    }
  }
  return badges;
}

export function filterNotes(notes: readonly ReviewNote[], filter: NoteFilter): ReviewNote[] {
  return notes.filter(
    (n) =>
      (filter.kind === 'all' || n.kind === filter.kind) &&
      (filter.status === 'all' || n.status === filter.status),
  );
}

/** Marks the notes whose node (or, for an edge, one end) is not in the graph any more. */
export function withVanished(
  notes: readonly ReviewNote[],
  existingIds: ReadonlySet<string>,
): DisplayedNote[] {
  return notes.map((n) => ({
    ...n,
    vanished: !existingIds.has(n.node) || (!!n.to && !existingIds.has(n.to)),
  }));
}

/** A graph is complete when no container says it holds children that are not in it. */
export function isCompleteGraph(nodes: readonly { childCount?: number | null }[]): boolean {
  return nodes.every((n) => n.childCount === null || n.childCount === undefined);
}

/** The id of the container a node id is written under: its last `::kind:name` segment dropped. */
export function idParent(id: string): string | null {
  const cut = id.lastIndexOf('::');
  return cut < 0 ? null : id.slice(0, cut);
}

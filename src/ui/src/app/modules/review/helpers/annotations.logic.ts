import type { Annotation, AnnotationKind, LaunchBrief, Node } from '../../../core/models/contract';

/** Annotations of the launch shown before "+ N more". */
export const ANNOTATIONS_SHOWN = 4;

/** The glyph of each kind of annotation (mockup `ANN_KIND`). */
export const ANNOTATION_GLYPHS: Record<AnnotationKind, string> = {
  review: '◎',
  question: '?',
  warning: '!',
  note: 'i',
};

/** "l. 4–6", or "l. 1" for a single line. */
export function annotationLines(lines: readonly [number, number]): string {
  return lines[0] === lines[1] ? `l. ${lines[0]}` : `l. ${lines[0]}–${lines[1]}`;
}

/** What the target of an annotation reads as in the lists. */
export type AnnotationTargetView =
  { type: 'pr' } | { type: 'unresolved'; at: string } | { type: 'node'; id: string; text: string };

/** `repo:path#Symbol` split into its parts; the repository is absent outside a workspace. */
function parseAt(at: string): { repo: string | null; path: string; symbol: string | null } {
  const match = /^([\w.-]+):(.*)$/.exec(at);
  const [path, symbol] = (match ? match[2] : at).split('#');
  return { repo: match ? match[1] : null, path, symbol: symbol ?? null };
}

const baseName = (path: string): string => path.split('/').pop() ?? path;

/** "session.ts › SessionStore.refresh · l. 4–6": the file, the symbol, the lines; a folder by its path. */
export function annotationTarget(annotation: Annotation): AnnotationTargetView {
  const { target } = annotation;
  if (target.type !== 'node') return target;
  const { repo, path, symbol } = parseAt(target.at);
  const place = symbol
    ? `${baseName(path)} › ${symbol}`
    : path.endsWith('/')
      ? path.replace(/\/+$/, '')
      : baseName(path);
  const lines = annotation.lines ? ` · ${annotationLines(annotation.lines)}` : '';
  return { type: 'node', id: target.id, text: `${repo ? `${repo} : ` : ''}${place}${lines}` };
}

/** What an annotation of the content of a node says about where it points: "SessionStore.refresh · l. 4–6". */
export function annotationDetail(annotation: Annotation, nodeId: string): string {
  const { target } = annotation;
  const here = target.type === 'node' && target.id !== nodeId;
  const { path, symbol } = here ? parseAt(target.at) : { path: '', symbol: null };
  return [here ? (symbol ?? path) : '', annotation.lines ? annotationLines(annotation.lines) : '']
    .filter(Boolean)
    .join(' · ');
}

/** The untreated annotations by node: aimed at the node itself, and rolled up into its ancestors. */
export function annotationCounts(
  annotations: readonly Annotation[],
  parentOf: (id: string) => string | null,
): { own: Map<string, number>; rolled: Map<string, number> } {
  const own = new Map<string, number>();
  const rolled = new Map<string, number>();
  for (const { done, target } of annotations) {
    if (done || target.type !== 'node') continue;
    own.set(target.id, (own.get(target.id) ?? 0) + 1);
    const seen = new Set<string>();
    for (let id: string | null = target.id; id !== null && !seen.has(id); id = parentOf(id)) {
      seen.add(id);
      rolled.set(id, (rolled.get(id) ?? 0) + 1);
    }
  }
  return { own, rolled };
}

/** The number on the badge of a node: its own on an open box, everything below on a closed one. */
export function annotationBadgeCount(
  annotations: readonly Annotation[],
  nodeId: string,
  parentOf: (id: string) => string | null,
  open: boolean,
): number {
  const counts = annotationCounts(annotations, parentOf);
  return (open ? counts.own : counts.rolled).get(nodeId) ?? 0;
}

/** The annotations of a node: its own and, for a file or a container, those of its content. */
export function annotationsOfNode(
  annotations: readonly Annotation[],
  node: Pick<Node, 'id' | 'kind'>,
  parentOf: (id: string) => string | null,
): Annotation[] {
  return annotations.filter(({ target }) => {
    if (target.type !== 'node') return false;
    if (target.id === node.id) return true;
    if (node.kind === 'symbol') return false;
    const seen = new Set<string>();
    for (let id = parentOf(target.id); id !== null && !seen.has(id); id = parentOf(id)) {
      if (id === node.id) return true;
      seen.add(id);
    }
    return false;
  });
}

/** The first four, and how many more there are (all of them once expanded). */
export function foldAnnotations(
  annotations: readonly Annotation[],
  expanded: boolean,
): { shown: Annotation[]; more: number } {
  return {
    shown: expanded ? [...annotations] : annotations.slice(0, ANNOTATIONS_SHOWN),
    more: Math.max(0, annotations.length - ANNOTATIONS_SHOWN),
  };
}

/**
 * Where the annotations of a block of diff go: under the row of their last line (`rows` holds the
 * new-side line number of each row, null for a removed line), else at the top of the block.
 * An annotation without lines is left out.
 */
export function placeAnnotations(
  annotations: readonly Annotation[],
  rows: readonly (number | null | undefined)[],
): { top: Annotation[]; after: Map<number, Annotation[]> } {
  const top: Annotation[] = [];
  const after = new Map<number, Annotation[]>();
  for (const annotation of annotations) {
    if (!annotation.lines) continue;
    const row = rows.indexOf(annotation.lines[1]);
    if (row < 0) top.push(annotation);
    else after.set(row, [...(after.get(row) ?? []), annotation]);
  }
  return { top, after };
}

/** The reception time as the tooltip of the source chip writes it. */
export function receivedAt(iso: string, language: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(language, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** The tooltip of the source chip: source, origin, reception time, and that relief did not check them. */
export function sourceTooltip(
  brief: Pick<LaunchBrief, 'source' | 'origin' | 'receivedAt'>,
  language: string,
  t: (key: string, params?: Record<string, unknown>) => string,
): string {
  return t('review.annotations.chipTitle', {
    source: brief.source,
    origin: brief.origin,
    received: receivedAt(brief.receivedAt, language),
  });
}

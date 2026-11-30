import type { GraphSnapshot, ReadingReason } from '../../../core/models/contract';

const FILE_MARK = '::file:';
const SYM_MARK = '::sym:';

export type RowStatus = 'added' | 'modified' | 'removed' | 'moved';

/** What a line of the reading order says: a status, a name, the folder under it, the full path. */
export interface RowView {
  status: RowStatus;
  /** The file name alone (the symbol name in symbol mode). */
  name: string;
  /** The folder under the name, relative to its system (the file name in symbol mode). */
  dir: string;
  /** The full path of the file, for the title of the line. */
  title: string;
  /** The system (or repository) the line is grouped under. */
  group: string;
}

/** The repository and the repository-relative path of the file an entry (file or symbol) is in. */
export function filePart(id: string): { repo: string | null; path: string } {
  const match = /^repo:([^/]+)\/(.*)$/s.exec(id);
  const repo = match ? match[1] : null;
  const rest = match ? match[2] : id;
  const at = rest.indexOf(FILE_MARK);
  if (at < 0) return { repo, path: rest };
  const start = at + FILE_MARK.length;
  const end = rest.indexOf(SYM_MARK, start);
  return { repo, path: end < 0 ? rest.slice(start) : rest.slice(start, end) };
}

/** The status dot of an entry: what the diff did to it. */
export function rowStatus(reasons: readonly ReadingReason[]): RowStatus {
  if (reasons.some((r) => r.kind === 'new')) return 'added';
  if (reasons.some((r) => r.kind === 'removed')) return 'removed';
  if (reasons.some((r) => r.kind === 'movedIdentical')) return 'moved';
  return 'modified';
}

/** The system of a path when the graph does not say: its first two folders, else the first. */
function guessSystem(path: string): string {
  const parts = path.split('/');
  if (parts.length >= 3) return parts.slice(0, 2).join('/');
  return parts.length === 2 ? parts[0] : '';
}

/** The line of an entry. `systemPath` is the folder of its system when the graph knows it. */
export function rowView(
  id: string,
  reasons: readonly ReadingReason[],
  symbols: boolean,
  systemPath: string | null,
): RowView {
  const { repo, path } = filePart(id);
  const system = systemPath ?? guessSystem(path);
  const file = path.split('/').pop() ?? path;
  const folder = path.slice(0, Math.max(0, path.length - file.length - 1));
  const under = system && folder.startsWith(system) ? folder.slice(system.length + 1) : folder;
  const symbol = id.includes(SYM_MARK) ? id.slice(id.indexOf(SYM_MARK) + SYM_MARK.length) : file;
  const group = system || folder || file;
  return {
    status: rowStatus(reasons),
    name: symbols ? symbol : file,
    dir: symbols ? file : under || system || '.',
    title: repo ? `${repo} · ${path}` : path,
    group: repo ? `${repo} · ${group}` : group,
  };
}

/** The folder of the system of each node (`package` or `service` with a path), found by the parents. */
export function systemPathOf(graph: GraphSnapshot): (id: string) => string | null {
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  return (id) => {
    for (let node = nodes.get(id); node; node = node.parent ? nodes.get(node.parent) : undefined) {
      if ((node.kind === 'package' || node.kind === 'service') && node.path != null) {
        return node.path;
      }
    }
    return null;
  };
}

/** What the sticky bar calls an entry: the file name, or the symbol name. */
export function shortName(id: string): string {
  const { path } = filePart(id);
  const at = id.indexOf(SYM_MARK);
  return at >= 0 ? id.slice(at + SYM_MARK.length) : (path.split('/').pop() ?? path);
}
